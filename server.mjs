import { homedir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { copyFile } from "node:fs/promises";
import { createServer } from "node:http";
import {
  readFile,
  writeFile,
  mkdir,
  rename,
  rm,
  readdir,
} from "node:fs/promises";
import { parseExcel } from "./src/workbook.js";
import { parseProducts, isProductSheet } from "./src/productSheet.js";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { LOGIN_PAGE } from "./worker/login.js";
import { upload } from "./upload.mjs";
import {
  organizeAccounts,
  readLogins,
  readOff,
  writeLogin,
  writeOff,
} from "./accountFiles.mjs";
import { folderFor, listFiles, organize } from "./collections.mjs";
import { readSales, parseSales } from "./src/salesSheet.js";
import {
  createdRange,
  productRange,
  savedFile,
  stockSum,
} from "./src/stats.js";
import { sameData } from "./src/salesDays.js";
import { parseStock } from "./src/stockSheet.js";
import {
  DATED,
  ISSUE_KINDS,
  checkIssue,
  mergeIssue,
} from "./src/issueSheet.js";
import { verifyStore } from "./src/verify.js";
import { matchLogin, registerLogin } from "./src/accounts.js";
import { checkOff, conflictsOf, syncPlan } from "./src/autoSync.js";
import { parseDetail } from "./src/details.js";
import { I18N } from "./src/i18n.js";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
process.chdir(fileURLToPath(new URL(".", import.meta.url)));
const port = Number(process.env.PORT) || 4318,
  host = "127.0.0.1",
  origin = "http://" + host + ":" + port;
const folder = "collections";
// 판매점 파일은 그 판매점이 등록된 로그인 ID 폴더에 저장하고, 읽을 때는 모든 계정을 함께 읽는다
const files = (kind) => listFiles(folder, kind);
const pathFor = async (kind, name, file) =>
  join(await folderFor(folder, await logins(), name, kind), file);
const accountFolder = "account"; // 로그인 ID마다 폴더 하나(비밀번호는 넣지 않는다)
const dev = process.argv.includes("--dev");
const vite =
  dev &&
  (await import("vite").then((v) =>
    v.createServer({
      server: {
        middlewareMode: true,
        cors: false,
        watch: { ignored: ["**/collections/**"] },
      },
    }),
  ));
let busy = false;
// 관리자 로그인: 조회는 누구나, 수집과 저장은 admin만. 서버를 끄면 로그인도 풀린다.
const SESSION_HOURS = 12;
const sessions = new Map(); // 토큰 -> 만료 시각
let failures = []; // 최근 1분간 로그인 실패 시각
const sessionOf = (req) =>
  /(?:^|;\s*)temu_session=([0-9a-f]{64})(?:;|$)/.exec(
    req.headers.cookie || "",
  )?.[1];
const isAdmin = (req) => (sessions.get(sessionOf(req)) || 0) > Date.now();
const sessionCookie = (value, age) =>
  "temu_session=" +
  value +
  "; Path=/; Max-Age=" +
  age +
  "; HttpOnly; SameSite=Strict";
async function login(req, res, reply) {
  const wanted = process.env.ADMIN_PASSWORD;
  if (!wanted) return reply(503, {});
  failures = failures.filter((t) => t > Date.now() - 60000);
  if (failures.length >= 10) return reply(429, {});
  let text = "";
  for await (const chunk of req) {
    text += chunk;
    if (text.length > 2000) return reply(400, {});
  }
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    return reply(400, {});
  }
  const digest = (v) => createHash("sha256").update(String(v)).digest();
  if (
    body?.id !== "admin" ||
    !timingSafeEqual(digest(body.password), digest(wanted))
  ) {
    failures.push(Date.now());
    return reply(401, {});
  }
  const token = randomBytes(32).toString("hex");
  sessions.set(token, Date.now() + SESSION_HOURS * 3600000);
  res.setHeader("Set-Cookie", sessionCookie(token, SESSION_HOURS * 3600));
  return reply(200, { role: "admin" });
}
// 터미널 진행 표시: [12:30:01] 메시지 (한국 시간)
const log = (...parts) =>
  console.log(
    "[" + new Date(Date.now() + 9 * 3600000).toISOString().slice(11, 19) + "]",
    ...parts,
  );
// 수동 내보내기는 바로 발송서 목록을 연다(로그인돼 있으면 그대로 목록이 뜬다)
const sellerHome =
  "https://seller.kuajingmaihuo.com/main/order-manager/shipping-list";
// 앱이 어느 브라우저에 떠 있든 이 컴퓨터의 Chrome(평소 로그인한 프로필)으로 판매자 센터를 연다
function openChrome() {
  const [cmd, args] =
    process.platform === "darwin"
      ? ["open", ["-a", "Google Chrome", sellerHome]]
      : process.platform === "win32"
        ? ["cmd", ["/c", "start", "", "chrome", sellerHome]]
        : ["google-chrome", [sellerHome]];
  return new Promise((resolve) => {
    const child = spawn(cmd, args, { detached: true, stdio: "ignore" });
    child.once("error", () => resolve(false));
    child.once("spawn", () => {
      child.unref();
      resolve(true);
    });
  });
}
// 파일명의 한국 시각(YYYY-MM-DD-HHMMSSmmm) -> "YYYY-MM-DD HH:MM:SS"
const collectedAt = (file) => {
  const m = /(\d{4}-\d\d-\d\d)-(\d\d)(\d\d)(\d\d)\d{3}\.xlsx$/.exec(file);
  return m ? m[1] + " " + m[2] + ":" + m[3] + ":" + m[4] : "";
};
// 등록한 Temu 로그인 ID와 판매점
const logins = () =>
  readLogins(accountFolder, (s) => validName(s.name) && Number.isInteger(s.no));
async function readJson(req) {
  let text = "";
  for await (const chunk of req) {
    text += chunk;
    if (text.length > 20000) throw Error("too large");
  }
  return JSON.parse(text);
}
const storeNames = (body) => {
  if (!Array.isArray(body?.names) || !body.names.every(validName))
    throw Error("stores");
  return body.names;
};
async function saveLogin(body) {
  const login = registerLogin(await logins(), body?.id, storeNames(body));
  await writeLogin(accountFolder, login);
  await tidy(); // 등록 전에 받아 둔 파일을 새 계정 폴더로
  log("로그인 ID 등록 ·", login.id, "· 판매점 " + login.stores.length + "개");
  return login;
}
async function syncState() {
  return {
    ready: !!process.env.CLOUD_URL,
    off: await readOff(accountFolder, await logins()),
  };
}
// 여러 창에서 동시에 끝나도 한 번에 하나씩 올려, 먼저 읽은 자료가 나중 자료를 덮지 않게 한다
let syncing = Promise.resolve();
function syncWeb(login) {
  const job = syncing.then(async () => {
    const { ready, off } = await syncState();
    if (!ready) return { skipped: "setup" };
    const keep = syncPlan(await logins(), off, login);
    if (!keep) return { skipped: "off" };
    log("웹에 올리는 중");
    const data = {
      latest: await latest(),
      products: await products(),
      sales: await sales(),
      stock: await stock(),
      issues: await issues(),
    };
    for (const k in data) data[k] = JSON.stringify(data[k]);
    await upload(data, process.env, (line) => log("  " + line), keep);
    return { ok: true };
  });
  syncing = job.catch(() => {});
  return job;
}
// 화면에서 읽은 발송서별 상품 정보(판매점마다 시간순으로 합침)
async function storeDetails() {
  const out = new Map();
  for (const { file, path } of await files("details")) {
    const match = /^(.+)__\d{4}-\d\d-\d\d-\d{9}\.json$/.exec(file);
    if (!match) continue;
    const { rows } = JSON.parse(await readFile(path, "utf8"));
    const map = out.get(match[1]) || {};
    for (const row of rows) {
      // 이번에 包裹详情을 건너뛴 행은 예전에 읽어 둔 내용을 이어서 쓴다
      // 예전 버전이 잘못 읽은 안내문 등은 버린다(SKU 표가 있어야 包裹详情)
      const ok = (t) => (/SKU ID/.test(t || "") ? t : "");
      const pkg = ok(row.pkg) || ok(map[row.fh]?.pkg) || "";
      map[row.fh] = {
        ...parseDetail({ ...row, pkg }),
        text: row.text,
        pkg,
      };
    }
    out.set(match[1], map);
  }
  return out;
}
async function saveDetails(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 8 * 1024 * 1024) throw Error("too large");
    chunks.push(chunk);
  }
  const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  if (!validName(body?.name) || !Array.isArray(body.rows)) throw Error("bad");
  // 같은 FH 번호는 한 행만 남긴다
  const unique = new Map();
  for (const r of body.rows) if (/^FH\d{8,}$/.test(r?.fh)) unique.set(r.fh, r);
  const rows = [...unique.values()].map((r) => ({
    fh: r.fh,
    text: String(r.text || "").slice(0, 8000),
    cells: (r.cells || []).map(String).slice(0, 60),
    extra: (r.extra || []).slice(0, 40).map((x) => [].concat(x).map(String)),
    imgs: (r.imgs || []).map(String).slice(0, 3),
    ...(typeof r.pkg === "string" && /SKU ID/.test(r.pkg)
      ? { pkg: r.pkg.slice(0, 8000) }
      : {}),
  }));
  // 화면의 店铺名称가 수집 중인 계정과 다르면 그 행은 버린다
  const wrongShop = rows.filter((r) => {
    const shop = parseDetail(r).shop;
    return shop && shop !== body.name;
  });
  if (wrongShop.length)
    rows.splice(0, rows.length, ...rows.filter((r) => !wrongShop.includes(r)));
  log(
    "상품 정보 ·",
    body.name,
    "· 화면 " +
      rows.length +
      "행 · 包裹详情 " +
      rows.filter((r) => r.pkg).length +
      "건",
    wrongShop.length ? "· 店铺名称 불일치 " + wrongShop.length + "행 제외" : "",
  );
  if (!rows.length)
    return { rows: 0, saved: false, wrongShop: wrongShop.length };
  const json = JSON.stringify({
    name: body.name,
    head: (body.head || []).map(String).slice(0, 40),
    api: (body.api || []).map(String).slice(0, 40),
    diag:
      JSON.stringify(body.diag || null).length < 200000
        ? body.diag || null
        : null,
    rows,
  });
  // 화면 구조 진단(가장 최근 것 하나만 유지)
  if (body.diag)
    await writeFile(
      await pathFor("details", body.name, ".diag-" + body.name + ".json"),
      JSON.stringify(body.diag, null, 1),
      { mode: 0o600 },
    );
  // 직전 저장본과 같으면 다시 저장하지 않는다
  const prev = (await files("details"))
    .filter((f) => f.file.startsWith(body.name + "__"))
    .at(-1);
  if (prev) {
    const old = JSON.parse(await readFile(prev.path, "utf8"));
    if (JSON.stringify(old.rows) === JSON.stringify(rows)) {
      log("  변경 없음 · 저장 안 함");
      return {
        rows: rows.length,
        saved: false,
        wrongShop: wrongShop.length,
        fhs: rows.map((r) => r.fh),
      };
    }
  }
  const file = body.name + "__" + stamp() + ".json";
  await writeFile(await pathFor("details", body.name, file), json, {
    mode: 0o600,
  });
  log("  저장 ·", "details/" + file);
  return {
    rows: rows.length,
    saved: true,
    file,
    wrongShop: wrongShop.length,
    fhs: rows.map((r) => r.fh),
  };
}
// 판매점마다 모든 수집본을 합친다. 같은 발송서 번호는 최근 수집본의 값(상태 등)을 쓴다.
async function latest() {
  const stores = new Map();
  for (const { file, path } of await files("orders")) {
    const match = /^(.+)__([0-9]{4}-[0-9]{2}-[0-9]{2}-[0-9]{9})\.xlsx$/.exec(
      file,
    );
    if (match)
      stores.set(match[1], [...(stores.get(match[1]) || []), { file, path }]);
  }
  if (!stores.size) return latestSingle();
  const details = await storeDetails();
  // 로그인 ID는 웹에도 올라가는 이 자료에 넣지 않고 계정 번호만 붙인다
  const numbers = new Map(
    (await logins()).flatMap((l, i) =>
      l.stores.map((s) => [s.name, { no: s.no, login: i + 1 }]),
    ),
  );
  const accounts = await Promise.all(
    [...stores].map(async ([name, list]) => {
      const rows = new Map();
      const history = [];
      let dup = 0;
      for (const { file, path } of list) {
        const data = parseExcel(await readFile(path), I18N.ko);
        let added = 0,
          changed = 0;
        for (const r of data.raw) {
          const old = rows.get(r[0]);
          if (!old) added++;
          else if (old[2] !== r[2]) changed++;
          rows.delete(r[0]); // 최근 값이 뒤로 가도록 다시 넣는다
          rows.set(r[0], r);
        }
        dup = data.dup;
        history.push({
          file,
          at: collectedAt(file),
          rows: data.raw.length,
          ...createdRange(data.raw), // 받은 발송서의 생성일 범위
          added,
          changed,
          total: rows.size,
        });
      }
      return {
        name,
        ...numbers.get(name), // no: 계정 번호, login: 몇 번째 로그인인지
        file: list.at(-1).file,
        files: list.length,
        history,
        details: details.get(name) || {},
        // FH 번호 기준으로 상품 정보가 붙은 발송서 수
        linked: [...rows.keys()].filter((fh) => details.get(name)?.[fh]).length,
        raw: [...rows.values()],
        dup,
      };
    }),
  );
  return { accounts, conflicts: conflictsOf(accounts) };
}
async function latestSingle() {
  const last = (await files("orders"))
    .filter((f) => /^\d{4}-\d\d-\d\d-\d{9}\.xlsx$/.test(f.file))
    .pop();
  if (!last) return null;
  const { file, path } = last;
  try {
    return { file: file || path, ...parseExcel(await readFile(path), I18N.ko) };
  } catch (e) {
    if (e.code === "ENOENT") return null;
    throw e;
  }
}
// 계정(판매점)마다 가장 최근 상품 기본정보 파일 하나
async function products() {
  const latestFile = new Map();
  for (const { file, path } of await files("products")) {
    const match = /^(.+)__\d{4}-\d\d-\d\d-\d{9}\.xlsx$/.exec(file);
    if (match) latestFile.set(match[1], { file, path });
  }
  const out = {};
  for (const [name, { file, path }] of latestFile)
    out[name] = { file, ...parseProducts(await readFile(path)) };
  return out;
}
const stamp = () =>
  new Date(Date.now() + 9 * 3600000)
    .toISOString()
    .slice(0, 23)
    .replace("T", "-")
    .replace(/[:.]/g, "");
async function saveProducts(req, name) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 20 * 1024 * 1024) throw Error("too large");
    chunks.push(chunk);
  }
  const bytes = Buffer.concat(chunks);
  const data = parseProducts(bytes);
  const file = name + "__" + stamp() + ".xlsx";
  await writeFile(await pathFor("products", name, file), bytes, {
    mode: 0o600,
  });
  return { file, ...data };
}
// 내려받은 상품 기본정보가 정말 그 판매점 것인지: 발송서 화면에서 읽어 둔 SKC와 겹치는지 본다.
// 다른 판매점의 SKC와만 겹치거나, 다른 판매점에 이미 저장된 파일과 똑같으면 저장하지 않는다.
async function verifyProducts(bytes, name, shopSeen) {
  const { items } = parseProducts(bytes);
  const skcs = new Set(items.map((x) => x.skc));
  const details = await storeDetails();
  const overlap = {};
  for (const [store, map] of details) {
    const known = new Set(
      Object.values(map)
        .map((d) => d.skc)
        .filter(Boolean),
    );
    overlap[store] = [...known].filter((x) => skcs.has(x)).length;
  }
  const others = Object.entries(overlap).filter(
    ([store, n]) => store !== name && n > 0,
  );
  const hash = createHash("sha256").update(bytes).digest("hex");
  let same = null;
  const paths = new Map((await files("products")).map((f) => [f.file, f.path]));
  for (const [store, info] of Object.entries(await products())) {
    const old = await readFile(paths.get(info.file));
    if (createHash("sha256").update(old).digest("hex") === hash) {
      same = store;
      if (store !== name) break;
    }
  }
  log(
    "  상품 엑셀 확인 · SKU " + items.length + "개 · SKC " + skcs.size + "개",
    "· 이 판매점 SKC 겹침 " + (overlap[name] || 0),
    others.length
      ? "· 다른 판매점 겹침 " + others.map(([s, n]) => s + " " + n).join(", ")
      : "",
    "· 화면 판매점명 " + (shopSeen ? "확인" : "못 찾음"),
  );
  if (same && same !== name)
    throw Error("wrongStore · " + same + "에 이미 저장된 파일과 같습니다");
  if (others.length && !overlap[name])
    throw Error("wrongStore · " + others[0][0] + "의 상품으로 보입니다");
  if (!overlap[name] && !shopSeen)
    throw Error("unverified · 이 판매점의 상품인지 확인할 수 없습니다");
  return { items, unchanged: same === name };
}
async function watchProducts(res, name, shopSeen) {
  const dir = join(homedir(), "Downloads");
  const before = new Set(await readdir(dir));
  res.writeHead(200, {
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
  });
  res.flushHeaders();
  log("상품 엑셀 대기 ·", name, "· ~/Downloads (최대 3분)");
  try {
    for (let i = 0; i < 360 && !res.destroyed; i++) {
      await delay(500);
      for (const e of await readdir(dir, { withFileTypes: true })) {
        if (!e.isFile() || before.has(e.name) || !/\.xlsx$/i.test(e.name))
          continue;
        before.add(e.name);
        const bytes = await readFile(join(dir, e.name));
        if (!isProductSheet(bytes)) continue; // 발송서 등 다른 엑셀은 건너뛴다
        log("  다운로드 확인 ·", e.name);
        const { items, unchanged } = await verifyProducts(
          bytes,
          name,
          shopSeen,
        );
        if (unchanged) {
          log("  변경 없음 · 저장 안 함");
          return res.end(JSON.stringify({ name, unchanged: true, items }));
        }
        const file = name + "__" + stamp() + ".xlsx";
        await writeFile(await pathFor("products", name, file), bytes, {
          mode: 0o600,
        });
        log("  저장 ·", file);
        return res.end(JSON.stringify({ name, file, items }));
      }
    }
    log("  상품 엑셀 없음 · 시간 초과");
    res.end("null");
  } catch (e) {
    log("  저장 안 함 ·", e.message.split("\n")[0]);
    res.end(JSON.stringify({ error: e.message.split("\n")[0] }));
  }
}
// 판매점마다 알고 있는 SKC·SKU·SPU 번호(발송서 화면 + 상품 기본정보)
async function knownIds() {
  const out = new Map();
  const add = (store, v) => {
    if (!v) return;
    if (!out.has(store)) out.set(store, new Set());
    out.get(store).add(String(v));
  };
  for (const [store, map] of await storeDetails())
    for (const d of Object.values(map)) {
      add(store, d.skc);
      add(store, d.spu);
      for (const x of d.skuIds || []) add(store, x);
    }
  for (const [store, info] of Object.entries(await products()))
    for (const x of info.items) {
      add(store, x.skc);
      add(store, x.spu);
      add(store, x.sku);
    }
  return out;
}
// 매출(마케팅 데이터) 수집본: 판매점마다 저장한 파일 목록
async function sales() {
  const out = {};
  for (const { file, path } of await files("sales")) {
    const m = /^(.+)__(\d{4}-\d\d-\d\d-\d{9})(?:__(.+))?\.xlsx$/.exec(file);
    if (!m) continue;
    let info = { head: [], items: [] };
    try {
      info = parseSales(await readFile(path));
    } catch {}
    (out[m[1]] ||= []).push({
      file,
      period: m[3] || "",
      rows: info.items.length,
      currency: info.currency || "",
      head: info.head.slice(0, 40),
      items: info.items,
    });
  }
  return out;
}
// 재고: 판매점마다 가장 최근에 읽은 화면 자료
async function stock() {
  const newest = new Map();
  for (const { file, path } of await files("stock")) {
    const m = /^(.+)__\d{4}-\d\d-\d\d-\d{9}\.json$/.exec(file);
    if (m) newest.set(m[1], { file, path });
  }
  const out = {};
  for (const [name, { file, path }] of newest) {
    const body = JSON.parse(await readFile(path, "utf8"));
    out[name] = { file, total: body.total, ...parseStock(body) };
  }
  return out;
}
// 수집 통계: 지금까지 저장한 모든 수집본(최근 것부터). 못 읽는 파일은 rows 없이 남긴다
async function stats() {
  const events = ((await latest())?.accounts || []).flatMap((a) =>
    a.history.map((h) => ({ kind: "orders", name: a.name, ...h })),
  );
  // read: 파일 내용 -> { rows, from, to }. 날짜가 없으면 파일 이름의 기간을 쓴다
  const add = async (kind, source, read) => {
    for (const { file, path } of await files(source)) {
      const info = savedFile(file);
      if (!info) continue;
      const [from = "", to = from] = info.period.split("~");
      const event = { kind, name: info.name, at: info.at, from, to, file };
      try {
        Object.assign(event, read(await readFile(path), info));
      } catch {
        event.rows = null;
      }
      events.push(event);
    }
  };
  const lines = (bytes) => JSON.parse(bytes.toString("utf8")).rows.length;
  await add("details", "details", (b) => ({ rows: lines(b) }));
  await add("goods", "products", (b) => {
    const { items } = parseProducts(b);
    return { rows: items.length, ...productRange(items) };
  });
  await add("sales", "sales", (b) => ({
    rows: parseSales(b).items.length,
  }));
  // 재고는 화면을 읽은 순간의 자료라 수집한 날이 곧 자료의 날짜다
  await add("stock", "stock", (b, { at }) => {
    const day = at.slice(0, 10);
    const { items } = parseStock(JSON.parse(b.toString("utf8")));
    return { rows: items.length, from: day, to: day, stock: stockSum(items) };
  });
  return events.sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
}
// 반품·이상·검사결과·품질: { 판매점: { 종류: { file, sets, periods } } }
async function issues() {
  const out = {};
  for (const kind of ISSUE_KINDS) {
    const stores = new Map();
    for (const { file, path } of await files(kind)) {
      const m = /^(.+)__\d{4}-\d\d-\d\d-\d{9}\.json$/.exec(file);
      if (m) stores.set(m[1], [...(stores.get(m[1]) || []), { file, path }]);
    }
    for (const [name, list] of stores) {
      const saved = [];
      for (const { file, path } of list)
        saved.push({ file, ...JSON.parse(await readFile(path, "utf8")) });
      (out[name] ||= {})[kind] = mergeIssue(kind, saved);
    }
  }
  return out;
}
async function saveIssue(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 20 * 1024 * 1024) throw Error("too large");
    chunks.push(chunk);
  }
  const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  const { name, kind } = body || {};
  if (
    !validName(name) ||
    !ISSUE_KINDS.includes(kind) ||
    !Array.isArray(body.sets)
  )
    throw Error("bad");
  if (!body.storeOk) throw Error("issueStore");
  const text = (list) =>
    []
      .concat(list || [])
      .map((c) => String(c ?? "").slice(0, 2000))
      .slice(0, 80);
  const sets = body.sets.slice(0, 10).map((s) => ({
    tab: String(s.tab || "").slice(0, 60),
    head: text(s.head),
    rows: (s.rows || []).slice(0, 20000).map(text),
    total: Number(s.total) || 0,
  }));
  const day = /^\d{4}-\d\d-\d\d$/;
  const { start, end } = body.period || {};
  if (DATED[kind] && !(day.test(start) && day.test(end) && start <= end))
    throw Error("issueDates");
  let short;
  try {
    short = checkIssue(kind, sets);
  } catch (e) {
    // 저장하지 않은 자료는 원인을 찾을 수 있게 판매점마다 최근 것 하나만 남긴다
    await writeFile(
      await pathFor(kind, name, ".diag-" + name + ".json"),
      JSON.stringify({ at: stamp(), failed: e.message, sets }, null, 1),
      { mode: 0o600 },
    );
    throw e;
  }
  // 상품 번호가 다른 판매점과 더 많이 겹치면 판매점이 바뀌지 않은 것이다
  const ids = new Set(
    sets.flatMap((s) => s.rows.join(" ").match(/\d{6,14}/g) || []),
  );
  const same = {};
  for (const [store, set] of await knownIds())
    same[store] = [...ids].filter((x) => set.has(x)).length;
  const other = Object.keys(same).find(
    (s) => s !== name && same[s] > (same[name] || 0),
  );
  const rows = sets.reduce((n, s) => n + s.rows.length, 0);
  log(
    kind,
    "·",
    name,
    "· " +
      sets
        .map((s) => (s.tab ? s.tab + " " : "") + s.rows.length + "행")
        .join(" / "),
    DATED[kind] ? "· " + start + "~" + end : "",
    short.length ? "· 덜 읽음 " + short.join(", ") : "",
  );
  if (other) throw Error("issueStore · " + other + "의 자료로 보입니다");
  const file = name + "__" + stamp() + ".json";
  await writeFile(
    await pathFor(kind, name, file),
    JSON.stringify({
      name,
      kind,
      ...(DATED[kind] ? { period: { start, end } } : {}),
      sets,
    }),
    { mode: 0o600 },
  );
  log("  저장 ·", file);
  return { name, file, rows, short };
}
async function saveStock(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 20 * 1024 * 1024) throw Error("too large");
    chunks.push(chunk);
  }
  const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  if (!validName(body?.name) || !Array.isArray(body.rows)) throw Error("bad");
  const { name } = body;
  // 화면 구조 확인용(판매점마다 가장 최근 것 하나)
  await writeFile(
    await pathFor("stock", name, ".diag-" + name + ".json"),
    JSON.stringify(body.diag || null, null, 1).slice(0, 200000),
    { mode: 0o600 },
  );
  const head = (body.head || []).map(String).slice(0, 80);
  const rows = body.rows.slice(0, 20000).map((r) =>
    []
      .concat(r)
      .map((c) => String(c ?? "").slice(0, 2000))
      .slice(0, 80),
  );
  const total = Number(body.total) || 0;
  const ids = new Set(
    rows.flatMap((r) => r.join(" ").match(/\d{6,14}/g) || []),
  );
  const overlap = {};
  for (const [store, set] of await knownIds())
    overlap[store] = [...ids].filter((x) => set.has(x)).length;
  const other = Object.entries(overlap)
    .filter(([store]) => store !== name)
    .sort((a, b) => b[1] - a[1])[0];
  log(
    "재고 ·",
    name,
    "· " + rows.length + "행" + (total ? " / 화면 표시 " + total + "건" : ""),
    "· 머리글 " + (head.join(" | ").replace(/\s+/g, " ").slice(0, 200) || "-"),
    "· 이 판매점 번호 겹침 " + (overlap[name] || 0),
    other?.[1] ? "· 다른 판매점 겹침 " + other.join(" ") : "",
    body.diag?.end ? "· " + String(body.diag.end).slice(0, 40) : "",
  );
  if (!rows.length) throw Error("stockEmpty");
  if (other && other[1] > (overlap[name] || 0))
    throw Error("wrongStore · " + other[0] + "의 자료로 보입니다");
  if (!overlap[name] && !body.storeOk)
    throw Error("unverified · 이 판매점 자료인지 확인할 수 없습니다");
  const file = name + "__" + stamp() + ".json";
  await writeFile(
    await pathFor("stock", name, file),
    JSON.stringify({ name, head, rows, total }),
    { mode: 0o600 },
  );
  log("  저장 ·", file);
  return { name, file, rows: rows.length, total };
}
async function watchSales(res, name, shopSeen, period) {
  const dir = join(homedir(), "Downloads");
  const before = new Set(await readdir(dir));
  res.writeHead(200, {
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
  });
  res.flushHeaders();
  log(
    "매출 엑셀 대기 ·",
    name,
    period ? "· " + period : "",
    "· ~/Downloads (최대 5분)",
  );
  try {
    for (let i = 0; i < 600 && !res.destroyed; i++) {
      await delay(500);
      for (const e of await readdir(dir, { withFileTypes: true })) {
        if (!e.isFile() || before.has(e.name) || !/\.xlsx$/i.test(e.name))
          continue;
        before.add(e.name);
        // 발송서·상품 기본정보 엑셀은 건너뛴다
        if (/^\d{4}-\d{2}-\d{2}( \(\d+\))?\.xlsx$/.test(e.name)) continue;
        const bytes = await readFile(join(dir, e.name));
        if (isProductSheet(bytes)) continue;
        log("  다운로드 확인 ·", e.name);
        const { sheets, ids } = readSales(bytes);
        const overlap = {};
        for (const [store, set] of await knownIds())
          overlap[store] = [...ids].filter((x) => set.has(x)).length;
        const others = Object.entries(overlap).filter(
          ([store, n]) => store !== name && n > 0,
        );
        log(
          "  매출 엑셀 확인 · " + (sheets[0]?.rows || 0) + "행",
          "· 머리글 " + (sheets[0]?.head.slice(0, 8).join(" | ") || "-"),
          "· 이 판매점 번호 겹침 " + (overlap[name] || 0),
          others.length
            ? "· 다른 판매점 겹침 " +
                others.map(([s, n]) => s + " " + n).join(", ")
            : "",
          "· 화면 판매점명 " + (shopSeen ? "확인" : "못 찾음"),
        );
        // 머리글만 있고 자료가 0행이면 저장하지 않는다(기간·조회가 안 먹었을 가능성)
        if (!sheets[0]?.rows) throw Error("salesEmpty");
        if (
          others.length &&
          (overlap[name] || 0) < Math.max(...others.map((o) => o[1]))
        )
          throw Error("wrongStore · " + others[0][0] + "의 자료로 보입니다");
        if (!overlap[name] && !shopSeen)
          throw Error("unverified · 이 판매점 자료인지 확인할 수 없습니다");
        const tag = period.replace(/[^\d~-]/g, "").slice(0, 30);
        // 다른 기간 자료와 내용이 똑같으면 기간이 바뀌지 않은 채 받은 것이다
        const items = parseSales(bytes).items;
        const same = ((await sales())[name] || []).find(
          (f) => f.period !== tag && sameData(items, f.items),
        );
        if (same) throw Error("salesSame · " + same.period);
        const file = name + "__" + stamp() + (tag ? "__" + tag : "") + ".xlsx";
        await writeFile(await pathFor("sales", name, file), bytes, {
          mode: 0o600,
        });
        log("  저장 ·", file);
        return res.end(
          JSON.stringify({
            name,
            file,
            rows: sheets[0]?.rows || 0,
            head: sheets[0]?.head.slice(0, 40) || [],
          }),
        );
      }
    }
    log("  매출 엑셀 없음 · 시간 초과");
    res.end("null");
  } catch (e) {
    log("  저장 안 함 ·", e.message.split("\n")[0]);
    res.end(JSON.stringify({ error: e.message.split("\n")[0] }));
  }
}
const validName = (name) =>
  typeof name === "string" &&
  !!name.trim() &&
  !/[\\/\x00-\x1f]|半托管|^\./.test(name) &&
  Buffer.byteLength(name) <= 200;
// 판매점별 기존 수집본의 발송서 번호와 가장 늦은 생성 시각
async function knownStores() {
  const known = new Map();
  for (const { file, path } of await files("orders")) {
    const match = /^(.+)__\d{4}-\d\d-\d\d-\d{9}\.xlsx$/.exec(file);
    if (!match) continue;
    const { raw } = parseExcel(await readFile(path), I18N.ko);
    const k = known.get(match[1]) || {
      ids: new Set(),
      status: new Map(),
      last: "",
    };
    for (const r of raw) {
      k.ids.add(r[0]);
      k.status.set(r[0], r[2]); // 파일을 시간순으로 읽으므로 최근 상태가 남는다
      if ((r[1] || "") > k.last) k.last = r[1];
    }
    known.set(match[1], k);
  }
  return known;
}
async function save(tmp, store) {
  const data = parseExcel(await readFile(tmp), I18N.ko);
  if (
    data.raw.length + data.dup !== (store?.count ?? 100) ||
    (store && !data.raw.some((r) => r[0] === store.first))
  )
    throw Error("Unexpected row count");
  // 계정이 뒤바뀐 파일은 저장하지 않는다
  const known = await knownStores();
  const { name, matched } = verifyStore(
    data.raw,
    known,
    store?.name,
    store?.page > 1,
  );
  // 새 발송서도, 상태가 바뀐 발송서도 없으면 같은 내용을 또 저장하지 않는다
  const prev = known.get(name)?.status || new Map();
  const added = data.raw.filter((r) => !prev.has(r[0])).length;
  const changed = data.raw.filter(
    (r) => prev.has(r[0]) && prev.get(r[0]) !== r[2],
  ).length;
  log(
    "엑셀 확인 ·",
    name || "판매점 미확인",
    "·",
    data.raw.length + "건 · 신규 " + added + " · 상태 변경 " + changed,
    matched ? "· 기존 발송서 " + matched + "건 일치" : "",
  );
  if (name && !added && !changed) {
    log("  변경 없음 · 저장 안 함");
    return {
      file: null,
      name,
      matched,
      added,
      changed,
      unchanged: true,
      ...data,
    };
  }
  const file =
    (name ? name + "__" : "") +
    new Date(Date.now() + 9 * 3600000)
      .toISOString()
      .slice(0, 23)
      .replace("T", "-")
      .replace(/[:.]/g, "") +
    ".xlsx";
  await rename(tmp, await pathFor("orders", name, file));
  log("  저장 ·", file);
  return { file, name, matched, added, changed, ...data };
}
async function watchChrome(res, store) {
  const dir = join(homedir(), "Downloads");
  const before = new Set(await readdir(dir));
  const tmp = folder + "/.download";
  res.writeHead(200, {
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
  });
  res.flushHeaders();
  log(
    "다운로드 대기 ·",
    store?.name || "수동 내보내기",
    "· ~/Downloads (최대 2분)",
  );
  try {
    for (let i = 0; i < 240 && !res.destroyed; i++) {
      await delay(500);
      const name = (await readdir(dir, { withFileTypes: true })).find(
        (e) =>
          e.isFile() &&
          !before.has(e.name) &&
          /^\d{4}-\d{2}-\d{2}( \(\d+\))?\.xlsx$/.test(e.name),
      );
      if (name) {
        log("  다운로드 확인 ·", name.name);
        await copyFile(join(dir, name.name), tmp);
        return res.end(JSON.stringify(await save(tmp, store)));
      }
    }
    log("  다운로드 없음 · 시간 초과");
    res.end("null");
  } catch (e) {
    log("  저장 안 함 ·", e.message.split("\n")[0]);
    res.end(JSON.stringify({ error: e.message.split("\n")[0] }));
  } finally {
    await rm(tmp, { force: true });
  }
}
await mkdir(accountFolder, { recursive: true, mode: 0o700 });
await mkdir(folder, { recursive: true, mode: 0o700 });
// account와 collections의 예전 파일을 계정 폴더로 옮긴다. 실패해도 예전 위치를 함께 읽으므로 앱은 쓸 수 있다
async function tidy() {
  try {
    const list = await logins();
    if (await organizeAccounts(accountFolder, list))
      log("계정 정보를 계정별 폴더로 옮겼습니다.");
    const { moved, kept } = await organize(folder, list);
    if (moved) log("수집 파일 " + moved + "개를 계정별 폴더로 옮겼습니다.");
    for (const path of kept) log("같은 이름이 있어 옮기지 않음 ·", path);
  } catch (e) {
    log("계정별 폴더로 옮기지 못함 ·", e.message);
  }
}
let ready = Promise.resolve(); // 파일을 옮기는 동안에는 자료를 읽지 않는다
const server = createServer(async (req, res) => {
  const path = req.url.split("?")[0];
  const reply = (status, data) => {
    res.writeHead(status, {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    });
    res.end(JSON.stringify(data));
  };
  if (req.headers.host !== host + ":" + port) return reply(403, {});
  // 이 앱의 화면, 또는 웹 화면의 요청을 전하는 Chrome 확장 프로그램(저장은 관리자 로그인이 따로 필요하다)
  const trusted =
    req.headers.origin === origin ||
    /^chrome-extension:\/\/[a-p]{32}$/.test(req.headers.origin || "");
  try {
    await ready;
    if (path.startsWith("/api/")) {
      if (req.headers["x-temu"] !== "1" || (req.headers.origin && !trusted))
        return reply(403, {});
      if (path === "/api/me" && req.method === "GET")
        return reply(
          200,
          isAdmin(req)
            ? { role: "admin", web: process.env.CLOUD_URL || "" }
            : { role: "viewer" },
        );
      if (path === "/api/login" && req.method === "POST")
        return await login(req, res, reply);
      if (path === "/api/logout" && req.method === "POST") {
        sessions.delete(sessionOf(req));
        res.setHeader("Set-Cookie", sessionCookie("", 0));
        return reply(200, {});
      }
      // 조회(GET) 말고는 모두 수집·저장이므로 관리자만 할 수 있다
      if (req.method !== "GET" && !isAdmin(req))
        return reply(401, { error: "login" });
      // 자동 싱크 설정(로그인 ID가 들어 있어 관리자만)
      if (path === "/api/sync" && !isAdmin(req))
        return reply(401, { error: "login" });
      if (path === "/api/sync" && req.method === "GET")
        return reply(200, await syncState());
      if (path === "/api/sync" && req.method === "PUT" && trusted) {
        try {
          const list = await logins();
          const off = checkOff(list, (await readJson(req))?.off);
          await writeOff(accountFolder, list, off);
          log("자동 싱크 설정 · 끈 계정 " + off.length + "개");
          return reply(200, await syncState());
        } catch (e) {
          return reply(422, { error: e.message });
        }
      }
      // 수집한 뒤 결과를 웹에 올린다. 본문의 login은 방금 수집한 로그인 ID
      if (path === "/api/sync" && req.method === "POST" && trusted) {
        try {
          const body = req.headers["content-type"]?.includes("json")
            ? await readJson(req)
            : {};
          return reply(200, await syncWeb(body?.login));
        } catch (e) {
          log("  웹에 올리지 못함 ·", e.message);
          return reply(422, { error: e.message });
        }
      }
      // 로그인 ID는 전화번호일 수 있어 목록도 관리자에게만 보인다
      if (path === "/api/accounts" && !isAdmin(req))
        return reply(401, { error: "login" });
      if (path === "/api/stats" && req.method === "GET")
        return isAdmin(req)
          ? reply(200, await stats())
          : reply(401, { error: "login" });
      if (path === "/api/accounts" && req.method === "GET")
        return reply(200, await logins());
      if (path === "/api/accounts" && req.method === "POST" && trusted) {
        try {
          return reply(200, await saveLogin(await readJson(req)));
        } catch (e) {
          return reply(422, { error: e.message });
        }
      }
      // 판매점 읽기 결과(최근 것 하나): 실패하면 어느 화면에서 막혔는지 본다
      if (path === "/api/accounts/diag" && req.method === "POST" && trusted) {
        let text = "";
        for await (const chunk of req) {
          text += chunk;
          if (text.length > 100000) return reply(413, {});
        }
        const body = { at: stamp(), ...JSON.parse(text) };
        log("판매점 읽기 ·", body.failed || (body.names || []).join(" / "));
        await writeFile(
          join(accountFolder, ".diag.json"),
          JSON.stringify(body, null, 1),
          { mode: 0o600 },
        );
        return reply(200, {});
      }
      // 새로 수집할 화면의 구조(최근 것 하나). 이 Mac에만 두고 웹에는 올리지 않는다
      if (path === "/api/survey" && req.method === "POST" && trusted) {
        let text = "";
        for await (const chunk of req) {
          text += chunk;
          if (text.length > 5000000) return reply(413, {});
        }
        const body = { at: stamp(), ...JSON.parse(text) };
        await writeFile(
          join(accountFolder, ".survey.json"),
          JSON.stringify(body, null, 1),
          { mode: 0o600 },
        );
        log("화면 구조 저장 · account/.survey.json");
        return reply(200, {});
      }
      // 수집 전: 지금 Chrome에 로그인된 판매점들이 등록된 로그인 ID와 맞는지 본다
      if (path === "/api/accounts/check" && req.method === "POST" && trusted) {
        try {
          const names = storeNames(await readJson(req));
          const { id } = matchLogin(await logins(), names);
          log("로그인 ID 확인 ·", id);
          return reply(200, { id });
        } catch (e) {
          log("로그인 ID 확인 실패 ·", e.message);
          return reply(422, { error: e.message });
        }
      }
      if (path === "/api/latest" && req.method === "GET")
        return reply(200, await latest());
      if (path === "/api/log" && req.method === "POST" && trusted) {
        let text = "";
        for await (const chunk of req) {
          text += chunk;
          if (text.length > 1000) break;
        }
        log(text.replace(/[\x00-\x1f]+/g, " ").slice(0, 300));
        return reply(200, {});
      }
      if (path === "/api/details" && req.method === "POST" && trusted) {
        try {
          return reply(200, await saveDetails(req));
        } catch (e) {
          return reply(422, { error: e.message });
        }
      }
      if (path === "/api/products" && req.method === "GET")
        return reply(200, await products());
      if (path === "/api/products" && req.method === "POST" && trusted) {
        let name;
        try {
          name = decodeURIComponent(req.headers["x-temu-store"] || "");
        } catch {
          return reply(400, {});
        }
        if (!validName(name)) return reply(400, {});
        try {
          return reply(200, await saveProducts(req, name));
        } catch (e) {
          return reply(422, { error: e.message });
        }
      }
      if (path === "/api/stock" && req.method === "GET")
        return reply(200, await stock());
      if (path === "/api/stock" && req.method === "POST" && trusted) {
        try {
          return reply(200, await saveStock(req));
        } catch (e) {
          return reply(422, { error: e.message.split("\n")[0] });
        }
      }
      if (path === "/api/issues" && req.method === "GET")
        return reply(200, await issues());
      if (path === "/api/issues" && req.method === "POST" && trusted) {
        try {
          return reply(200, await saveIssue(req));
        } catch (e) {
          return reply(422, { error: e.message.split("\n")[0] });
        }
      }
      if (path === "/api/sales" && req.method === "GET")
        return reply(200, await sales());
      if (path === "/api/sales/watch" && req.method === "POST" && trusted) {
        let name, period;
        try {
          name = decodeURIComponent(req.headers["x-temu-store"] || "");
          period = decodeURIComponent(req.headers["x-temu-period"] || "");
        } catch {
          return reply(400, {});
        }
        if (!validName(name) || period.length > 60) return reply(400, {});
        if (busy) return reply(409, {});
        busy = true;
        try {
          return await watchSales(
            res,
            name,
            req.headers["x-temu-shop-seen"] === "1",
            period,
          );
        } finally {
          busy = false;
        }
      }
      if (path === "/api/products/watch" && req.method === "POST" && trusted) {
        let name;
        try {
          name = decodeURIComponent(req.headers["x-temu-store"] || "");
        } catch {
          return reply(400, {});
        }
        if (!validName(name)) return reply(400, {});
        if (busy) return reply(409, {});
        busy = true;
        try {
          return await watchProducts(
            res,
            name,
            req.headers["x-temu-shop-seen"] === "1",
          );
        } finally {
          busy = false;
        }
      }
      if (path === "/api/chrome" && req.method === "POST" && trusted) {
        if (busy) return reply(409, {});
        busy = true;
        try {
          const meta = req.headers["x-temu-store"];
          let store = null;
          if (meta) {
            try {
              store = JSON.parse(decodeURIComponent(meta));
            } catch {
              return reply(400, {});
            }
            if (
              !store ||
              typeof store.name !== "string" ||
              !store.name.trim() ||
              /[\\/\x00-\x1f]|半托管/.test(store.name) ||
              Buffer.byteLength(store.name) > 200 ||
              !/^FH\d{8,}$/.test(store.first) ||
              !Number.isInteger(store.count) ||
              store.count < 1 ||
              store.count > 100 ||
              !(store.page === undefined || Number.isInteger(store.page))
            )
              return reply(400, {});
          }
          if (req.headers["x-temu-open"] === "1" && !(await openChrome()))
            return reply(500, { error: "chrome" });
          return await watchChrome(res, store);
        } finally {
          busy = false;
        }
      }
      return reply(404, {});
    }
    if (path === "/temu.html") {
      res.writeHead(302, { Location: "/" });
      return res.end();
    }
    if (path === "/login") {
      res.writeHead(isAdmin(req) ? 302 : 200, {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
        ...(isAdmin(req) ? { Location: "/" } : {}),
      });
      return res.end(isAdmin(req) ? "" : LOGIN_PAGE);
    }
    if (vite) return vite.middlewares(req, res);
    const asset = path === "/" ? "/index.html" : path;
    if (!/^\/(index\.html|assets\/[\w.-]+\.(js|css|woff2))$/.test(asset))
      return reply(404, {});
    const body = await readFile("dist" + asset);
    res.setHeader(
      "Content-Type",
      asset.endsWith(".js")
        ? "text/javascript"
        : asset.endsWith(".css")
          ? "text/css"
          : asset.endsWith(".woff2")
            ? "font/woff2"
            : "text/html; charset=utf-8",
    );
    res.end(body);
  } catch (e) {
    console.error(e.message.split("\n")[0]);
    reply(500, {});
  }
});

server.once("error", async (error) => {
  if (vite) await vite.close();
  if (error.code !== "EADDRINUSE") {
    console.error(error.message);
    process.exitCode = 1;
    return;
  }
  try {
    const response = await fetch(origin, {
      redirect: "error",
      signal: AbortSignal.timeout(2000),
    });
    if (
      response.ok &&
      (await response.text()).includes("<title>Temu 발송서 분류</title>")
    ) {
      // 이미 떠 있는 서버가 예전 코드면(새 기능 주소가 404) 그 서버를 먼저 꺼야 한다
      const probe = await fetch(origin + "/api/stock", {
        headers: { "X-Temu": "1" },
        signal: AbortSignal.timeout(2000),
      }).catch(() => null);
      if (probe?.status === 404) {
        let pid = "";
        try {
          const { execFileSync } = await import("node:child_process");
          pid = execFileSync("lsof", ["-tiTCP:" + port, "-sTCP:LISTEN"])
            .toString()
            .trim();
        } catch {}
        console.error(
          "예전 버전의 Temu 서버가 이미 " +
            port +
            "번 포트를 쓰고 있어서 새 서버를 띄우지 못했습니다." +
            (pid ? " (PID " + pid + ")" : ""),
        );
        console.error(
          "그 서버를 띄운 터미널 창에서 Ctrl+C를 누르거나, kill " +
            (pid || "<PID>") +
            " 후 npm start를 다시 실행하세요.",
        );
        process.exitCode = 1;
        return;
      }
      console.log("Temu 발송서 분류가 이미 실행 중입니다.");
      console.log("Chrome에서 열기 → " + origin + "/");
      if (dev)
        console.log("개발 서버를 새로 시작하려면 기존 서버를 먼저 종료하세요.");
      return;
    }
  } catch {
    // The port may belong to a non-HTTP service.
  }
  console.error(
    port + "번 포트가 사용 중이며 Temu 앱의 응답을 확인할 수 없습니다.",
  );
  process.exitCode = 1;
});
server.listen(port, host, () => {
  console.log(origin);
  // 평소 쓰는 포트를 차지했을 때만 옮긴다. 예전 코드의 서버가 떠 있거나
  // npm run sync가 잠깐 띄운 서버이면 파일을 건드리지 않는다
  if (port === 4318 || process.env.TEMU_ORGANIZE === "1") ready = tidy();
});
