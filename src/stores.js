import { eachDay } from "./salesDays";
import { local, send } from "./local";
// 서버 터미널에 진행 상황을 한 줄 남긴다(실패해도 수집은 계속)
export function note(text) {
  local("/api/log", {
    method: "POST",
    headers: { "X-Temu": "1", "Content-Type": "text/plain" },
    body: text,
  }).catch(() => {});
}
export const MODE = {
  download: "다운로드만",
  skc: "다운로드 + SKC 매칭",
  sku: "다운로드 + SKC·SKU 매칭",
  skcOnly: "SKC 매칭만",
  skuOnly: "SKC·SKU 매칭만",
  pkgOnly: "SKU 매칭만",
};
// 판매자 센터를 새로 열어 지금 로그인된 판매점을 읽는다(이전 ID의 화면이 남아 있을 수 있다)
async function openFresh(back = false) {
  const opened = await send(
    { action: "open", fresh: true, back },
    290000, // 로그인 화면이 나오면 사용자가 로그인할 때까지 기다린다
  );
  if (!opened.fresh) throw Error("path"); // 새로 열 줄 모르는 이전 확장 프로그램
  return opened;
}
// 판매자 센터를 열고, 지금 로그인된 판매점들이 account 폴더에 등록된 로그인 ID 것인지 확인한다.
// only: 고른 판매점(비우면 이 로그인의 모두). 다른 로그인의 판매점은 others로 돌려준다.
// login: 수집하려는 로그인 ID. 지금 Chrome에 다른 ID가 로그인돼 있으면 시작하지 않는다.
async function openLogin(only = [], login = "") {
  const { names, tabId, current } = await openFresh();
  const res = await local("/api/accounts/check", {
    method: "POST",
    headers: { "X-Temu": "1", "Content-Type": "application/json" },
    body: JSON.stringify({ names }),
  });
  if (res.status === 404) throw Error("serverOld");
  const found = await res.json();
  if (!res.ok) throw Error(found.error || "stores");
  if (login && found.id !== login) throw Error("loginWrong");
  note("판매점 확인 · " + names.join(" / ") + " · 현재 " + current);
  // 처음 보던 판매점이 대상이면 마지막에 수집해 그 판매점으로 끝낸다
  const targets = names.filter((n) => n !== current);
  if (names.includes(current)) targets.push(current);
  const picked = (n) => !only.length || only.includes(n);
  const others = only.filter((n) => !names.includes(n));
  if (others.length)
    note("다른 로그인 ID의 판매점은 건너뜀 · " + others.join(" / "));
  return {
    tabId,
    targets: targets.filter(picked),
    others: others.map((name) => ({ name, error: "otherLogin" })),
  };
}
// 로그인 ID 등록: 지금 로그인된 판매점 이름만 읽는다(半托管 제외)
export const readStores = async () => (await openFresh(true)).names;
// 판매점 읽기 결과를 이 Mac의 account 폴더에 남긴다(실패 원인 확인용, 웹에는 올리지 않는다)
export async function reportRead(result) {
  const info = await send({ action: "diagnose" }, 5000).catch((e) => ({
    error: e.message,
  }));
  await local("/api/accounts/diag", {
    method: "POST",
    headers: { "X-Temu": "1", "Content-Type": "application/json" },
    body: JSON.stringify({ ...result, ...info }),
  }).catch(() => {});
}
// 새로 수집할 네 화면의 구조를 읽어 이 Mac의 account/.survey.json에 남긴다. 읽지 못한 화면 수를 돌려준다
export async function surveyPages(progress) {
  const { tabId, names, current } = await openFresh();
  const pages = {};
  for (const page of ["returns", "exceptions", "qc", "quality"]) {
    progress(Object.keys(pages).length + 1 + "/4");
    note("화면 구조 읽기 · " + page);
    pages[page] = await send({ action: "survey", tabId, page }, 300000).catch(
      (e) => ({ error: e.message }),
    );
    if (pages[page].error === "action") throw Error("path"); // 이전 확장 프로그램
  }
  const res = await local("/api/survey", {
    method: "POST",
    headers: { "X-Temu": "1", "Content-Type": "application/json" },
    body: JSON.stringify({ names, current, pages }),
  });
  await send({ action: "open" }).catch(() => {});
  if (!res.ok) throw Error(res.status === 404 ? "serverOld" : "save");
  return Object.values(pages).filter(
    (p) => p.error || /\/(login|auth)/.test(p.url),
  ).length;
}
// known(name): 이미 包裹详情을 읽어 둔 FH 번호 목록(다시 열지 않음)
// pages: 판매점마다 받을 페이지 수(1페이지 = 최신 100건)
// mode: "download" 엑셀만 · "skc" 엑셀 + 목록 화면 상품·SKC · "sku" 여기에 包裹详情 SKU까지
export async function collectStores(
  progress,
  save,
  known = () => [],
  mode = "sku",
  only = [],
  login = "",
  pages = 1,
) {
  note("수집 시작 · " + MODE[mode] + " · 판매자 센터 탭 여는 중");
  const { tabId, targets } = await openLogin(only, login);
  // 목록 화면(필요하면 包裹详情까지)에서 상품 정보를 읽어 저장하고 FH 번호로 짝을 확인한다
  // pkgOnly: SKU가 아직 없는 발송서의 包裹详情만 열고, 그 결과만 저장한다
  async function readDetails(name, count, pkg, data, pkgOnly = false) {
    try {
      note(
        pkg
          ? "  상품 정보 읽는 중 · 包裹详情 최대 " +
              (count - known(name).length) +
              "건 열기"
          : "  상품 정보 읽는 중 · 목록 화면(SKC)",
      );
      // 包裹详情을 하나씩 열기 때문에 넉넉히 기다린다(최대 15분)
      const details = await send(
        {
          action: "details",
          tabId,
          count,
          skip: known(name),
          pkg,
        },
        15 * 60000,
      );
      if (pkgOnly) {
        details.rows = details.rows.filter((x) => x.pkg);
        note(
          "  包裹详情에서 SKU를 새로 읽은 발송서 " + details.rows.length + "건",
        );
      }
      const r = await local("/api/details", {
        method: "POST",
        headers: { "X-Temu": "1", "Content-Type": "application/json" },
        body: JSON.stringify({ name, ...details }),
      });
      const saved = r.ok ? await r.json() : {};
      data.details = saved.rows || 0;
      data.wrongShop = saved.wrongShop || 0;
      // 내려받은 발송서마다 화면 행이 하나씩 있어야 한다(FH 번호 기준 1:1)
      const got = new Set(saved.fhs || []);
      data.missing = data.raw.map((x) => x[0]).filter((fh) => !got.has(fh));
      if (data.matchOnly) {
        // 매칭만: 화면에서 읽은 행 수를 목록 건수와 비교한다
        data.read = got.size;
        data.expected = count;
        note("  화면에서 읽은 발송서 " + got.size + "/" + count + "건");
        return data;
      }
      note(
        "  상품 정보 매칭 " +
          (data.raw.length - data.missing.length) +
          "/" +
          data.raw.length +
          "건" +
          (data.missing.length
            ? " · 빠짐 " + data.missing.slice(0, 5).join(", ")
            : ""),
      );
    } catch (e) {
      note("  상품 정보 읽기 실패 · " + e.message);
      data.details = 0;
      data.missing = data.raw.map((x) => x[0]);
    }
    return data;
  }
  const results = [];
  const seen = new Set(); // 이미 읽은 페이지의 첫 발송서(판매점·페이지가 안 바뀐 것을 잡는다)
  for (const name of targets) {
    const n = results.length + 1 + "/" + targets.length;
    note(n + " · " + name + " · 판매점 전환·내보내기 준비");
    let all;
    for (let page = 1; page <= pages; page++) {
      progress(n, name + (pages > 1 ? " · " + page + "/" + pages + "p" : ""));
      if (page > 1) note("  " + page + "페이지로 이동");
      try {
        const data = await onePage(name, page);
        if (!data) {
          note("  마지막 페이지까지 받음 · " + (page - 1) + "페이지");
          break;
        }
        const ids = new Set(all?.raw.map((x) => x[0]));
        if (data.raw.length && data.raw.every((x) => ids.has(x[0])))
          throw Error("pageSame");
        all = addPage(all, data);
      } catch (e) {
        // 뒤 페이지를 못 받아도 앞 페이지는 저장돼 있으므로 다음 판매점으로 넘어간다
        if (page === 1) throw e;
        note("  " + page + "페이지 실패 · " + e.message);
        all.pageError = { page, error: e.message };
        await reportRead({ step: "page", page, failed: e.message });
        break;
      }
    }
    results.push(all);
  }
  note("수집 완료 · " + results.length + "개 판매점");
  return results;
  // 한 페이지를 받아 저장한다. 그 페이지가 없으면 null
  async function onePage(name, page) {
    const matchOnly = ["skcOnly", "skuOnly", "pkgOnly"].includes(mode);
    const info = await send(
      page > 1
        ? { action: "page", tabId, page, exportIt: !matchOnly }
        : { action: matchOnly ? "visit" : "prepare", tabId, target: name },
    );
    if (info.end) return null;
    if (seen.has(info.first)) throw Error(page > 1 ? "pageSame" : "wrongStore");
    seen.add(info.first);
    // 매칭만: 엑셀은 받지 않고 목록 화면만 읽어 이미 저장된 발송서와 FH 번호로 연결한다
    if (matchOnly)
      return readDetails(
        name,
        info.count,
        mode !== "skcOnly",
        { name, raw: [], matchOnly: true, pkgOnly: mode === "pkgOnly" },
        mode === "pkgOnly",
      );
    const controller = new AbortController();
    try {
      const res = await local("/api/chrome", {
        method: "POST",
        headers: {
          "X-Temu": "1",
          "X-Temu-Store": encodeURIComponent(
            JSON.stringify({ name, ...info, page }),
          ),
        },
        signal: controller.signal,
      });
      if (!res.ok) throw Error("watch");
      note(
        "  내보내기 확인 클릭 · 첫 발송서 " +
          info.first +
          " · " +
          info.count +
          "건",
      );
      await send({ action: "confirm", tabId, info });
      const data = await res.json();
      if (data?.error) throw Error(data.error);
      if (data?.name !== name) throw Error("file");
      if (!data.unchanged) save(data); // 바뀐 것이 없으면 저장하지 않았다
      // 같은 화면의 표에서 발송서별 상품·수량을 읽어 따로 저장한다(실패해도 수집은 계속)
      return mode === "download"
        ? data
        : await readDetails(name, data.raw.length, mode === "sku", data);
    } finally {
      controller.abort();
    }
  }
}
// 판매점 하나의 페이지별 결과를 합친다
function addPage(all, data) {
  if (!all) return { ...data, pages: 1 };
  const out = { ...all, pages: all.pages + 1 };
  out.raw = [...all.raw, ...data.raw];
  out.unchanged = all.unchanged && data.unchanged;
  if (all.missing || data.missing)
    out.missing = [...(all.missing || []), ...(data.missing || [])];
  for (const k of [
    "added",
    "changed",
    "details",
    "wrongShop",
    "read",
    "expected",
  ])
    if (k in all || k in data) out[k] = (all[k] || 0) + (data[k] || 0);
  return out;
}

// 상품 기본정보: 판매점마다 상품 목록(agentseller goods/list)에서 下载查询结果로 엑셀을 받는다.
// 서버가 그 엑셀의 SKC가 이 판매점 발송서와 겹치는지 확인한 뒤에만 저장한다.
// only: 고른 판매점 이름 목록(비우면 이 로그인의 모두). 한 곳이 실패해도 나머지는 계속한다.
export async function collectProducts(progress, only = [], login = "") {
  note("상품 정보 수집 시작 · 판매자 센터 탭 여는 중");
  const { tabId, targets, others } = await openLogin(only, login);
  const results = [];
  for (const name of targets) {
    const n = results.length + 1 + "/" + targets.length;
    progress(n, name);
    note(n + " · " + name + " · 판매점 전환 → 상품 목록 열기");
    try {
      results.push(await one(name));
    } catch (e) {
      note("  " + name + " 실패 · " + e.message);
      results.push({ name, error: e.message });
    }
  }
  // 다음 발송서 수집을 위해 판매자 센터로 돌려 둔다
  await send({ action: "open" }).catch(() => {});
  results.push(...others);
  note(
    "상품 정보 수집 완료 · 성공 " +
      results.filter((r) => !r.error).length +
      " / " +
      results.length,
  );
  return results;
  async function one(name) {
    const info = await send({ action: "goods", tabId, target: name }, 180000);
    note(
      "  상품 목록 " +
        (info.total ? info.total + "건 · " : "") +
        "화면 판매점명 " +
        (info.shopSeen ? "확인" : "못 찾음"),
    );
    const ag = info.agentStore || {};
    note(
      ag.ok
        ? "  agentseller 판매점 전환 확인 · " + ag.current
        : "  agentseller 판매점 전환 실패 · " +
            (ag.current ? "현재 " + ag.current : ag.error || "") +
            (ag.top ? " · 헤더: " + ag.top.slice(0, 200) : ""),
    );
    if (ag.current && ag.current !== name)
      throw Error("agentStore · " + ag.current);
    if (!info.ready) throw Error("goodsButton");
    const controller = new AbortController();
    try {
      const res = await local("/api/products/watch", {
        method: "POST",
        headers: {
          "X-Temu": "1",
          "X-Temu-Store": encodeURIComponent(name),
          "X-Temu-Shop-Seen": info.shopSeen ? "1" : "0",
        },
        signal: controller.signal,
      });
      // 404: 서버가 이 기능 이전 버전이면 npm start로 다시 띄워야 한다
      if (!res.ok) throw Error(res.status === 404 ? "serverOld" : "watch");
      note("  下载查询结果 클릭");
      const clicked = await send({ action: "goodsExport", tabId });
      if (clicked.dialog) note("  확인 창 · " + clicked.dialog.slice(0, 80));
      const data = await res.json();
      if (!data) throw Error("goodsTimeout");
      if (data.error) throw Error(data.error);
      return data;
    } finally {
      controller.abort();
    }
  }
}

// 매출(마케팅 데이터): 판매점마다 data-full에서 기간 선택 → 조회 → 500개 → 批量导出数据.
// period: { preset: "7"|"30"|"", start, end }  only: 고른 판매점(비우면 모두)
// period.daily: 하루씩 나눠 받는다. have(name): 이미 받아 둔 날짜(건너뜀)
export async function collectSales(
  progress,
  only = [],
  period = {},
  have = () => [],
  login = "",
) {
  note(
    "매출 수집 시작 · " +
      period.start +
      "~" +
      period.end +
      (period.daily ? " · 날짜별" : "") +
      " · 판매자 센터 탭 여는 중",
  );
  const { tabId, targets, others } = await openLogin(only, login);
  const results = [];
  for (const name of targets) {
    const n = results.length + 1 + "/" + targets.length;
    progress(n, name);
    note(n + " · " + name + " · 판매점 전환 → 마케팅 데이터 열기");
    try {
      results.push(
        period.daily ? await byDay(name, n) : await one(name, period),
      );
    } catch (e) {
      note("  " + name + " 실패 · " + e.message);
      results.push({ name, error: e.message });
    }
  }
  await send({ action: "open" }).catch(() => {});
  results.push(...others);
  note(
    "매출 수집 완료 · 성공 " +
      results.filter((r) => !r.error).length +
      " / " +
      results.length,
  );
  return results;
  async function byDay(name, n) {
    const done = new Set(have(name));
    const all = eachDay(period.start, period.end);
    const days = all.filter((d) => !done.has(d));
    if (days.length < all.length)
      note("  이미 받은 날짜 " + (all.length - days.length) + "일은 건너뜀");
    const out = {
      name,
      rows: 0,
      days: 0,
      skipped: all.length - days.length,
      empty: 0,
      emptyDays: [],
    };
    const failed = [];
    let open = false; // 이 판매점의 마케팅 데이터 화면이 이미 열려 있는지
    for (const d of days) {
      progress(n, name + " · " + d);
      note("  " + d);
      try {
        const got = await one(name, { preset: "", start: d, end: d }, open);
        open = true;
        if (got.none) {
          out.empty++;
          out.emptyDays.push(d);
        } else {
          out.days++;
          out.rows += got.rows;
        }
      } catch (e) {
        note("  " + d + " 실패 · " + e.message);
        failed.push(d);
        // 날짜가 안 먹거나 판매점이 다르면 나머지 날도 같으므로 그만둔다
        if (
          /^(salesDates|salesExtOld|salesSame|agentStore|serverOld|wrongStore)/.test(
            e.message,
          ) ||
          failed.length >= 3
        )
          throw Error(e.message);
        open = false;
      }
    }
    if (failed.length) throw Error("salesDays · " + failed.join(", "));
    return out;
  }
  async function one(name, period, again = false) {
    const info = await send(
      {
        ...period,
        action: again ? "salesPeriod" : "sales",
        tabId,
        target: name,
      },
      180000,
    );
    note(
      "  " +
        info.steps.join(" → ") +
        (info.dates?.length ? " · 기간 " + info.dates.join(" ~ ") : "") +
        (info.total ? " · " + info.total + "건" : "") +
        " · 화면 판매점명 " +
        (info.shopSeen ? "확인" : "못 찾음"),
    );
    const ag = info.agentStore || {};
    if (!again)
      note(
        ag.ok
          ? "  agentseller 판매점 전환 확인 · " + ag.current
          : "  agentseller 판매점 전환 실패 · " +
              (ag.current ? "현재 " + ag.current : ag.error || "") +
              (ag.top ? " · 헤더: " + ag.top.slice(0, 200) : ""),
      );
    if (ag.current && ag.current !== name)
      throw Error("agentStore · " + ag.current);
    if (!info.ready) throw Error("salesButton");
    if (!("verified" in info)) throw Error("salesExtOld");
    // 고른 기간이 화면에 그대로 들어갔을 때만 받는다(다른 기간 자료가 그 날짜로 저장되는 것을 막음)
    if (!info.verified) {
      note(
        "  화면 기간 " +
          (info.dates.join(" ~ ") || "못 찾음") +
          " · 요청 " +
          period.start +
          " ~ " +
          period.end +
          " · 입력칸 " +
          (info.inputs || []).join(" | "),
      );
      throw Error("salesDates");
    }
    const label = period.start + "~" + period.end;
    if (info.total === "0") {
      note("  이 기간에는 자료가 없음(0건)");
      if (again || period.start === period.end)
        return { name, rows: 0, none: true };
    }
    const controller = new AbortController();
    try {
      const res = await local("/api/sales/watch", {
        method: "POST",
        headers: {
          "X-Temu": "1",
          "X-Temu-Store": encodeURIComponent(name),
          "X-Temu-Shop-Seen": info.shopSeen ? "1" : "0",
          "X-Temu-Period": encodeURIComponent(label),
        },
        signal: controller.signal,
      });
      if (!res.ok) throw Error(res.status === 404 ? "serverOld" : "watch");
      const clicked = await send({ action: "salesExport", tabId });
      note(
        "  전체 선택 " +
          clicked.selected +
          "/" +
          clicked.rows +
          "행 → 批量导出数据 클릭" +
          (info.total && Number(info.total) > clicked.selected
            ? " · 전체 " + info.total + "건 중 이 페이지만 내보냄"
            : ""),
      );
      if (clicked.dialog) note("  확인 창 · " + clicked.dialog.slice(0, 80));
      const data = await res.json();
      if (!data) throw Error("salesTimeout");
      if (data.error) throw Error(data.error);
      return data;
    } finally {
      controller.abort();
    }
  }
}

// 반품·이상·검사결과·품질: 판매점마다 화면의 표를 (탭이 있으면 모두) 읽어 저장한다.
// kind: returns | exceptions | qc | quality
// period: { start, end }(반품·이상만 쓴다), tabs: 받을 탭(검사결과·품질만 쓴다)
export async function collectIssue(
  kind,
  progress,
  only,
  { period, tabs },
  login = "",
) {
  const probe = await local("/api/issues", { headers: { "X-Temu": "1" } });
  if (probe.status === 404) throw Error("serverOld");
  note(kind + " 수집 시작 · 판매자 센터 탭 여는 중");
  const { tabId, targets, others } = await openLogin(only, login);
  const results = [];
  for (const name of targets) {
    const n = results.length + 1 + "/" + targets.length;
    progress(n, name);
    note(n + " · " + name + " · 판매점 전환 → " + kind + " 화면 읽기");
    try {
      const page = await send(
        { action: "issue", page: kind, tabId, target: name, tabs, ...period },
        15 * 60000,
      );
      if (page.steps.length) note("  " + page.steps.join(" → "));
      const res = await local("/api/issues", {
        method: "POST",
        headers: { "X-Temu": "1", "Content-Type": "application/json" },
        body: JSON.stringify({ name, kind, period, ...page }),
      });
      const data = await res.json();
      if (!res.ok) throw Error(data.error || "save");
      results.push(data);
      if (data.short.length)
        results.push({ name, error: "issueShort · " + data.short.join(", ") });
    } catch (e) {
      if (e.message === "action") throw Error("path"); // 이전 확장 프로그램
      note("  " + name + " 실패 · " + e.message);
      if (e.message.startsWith("issue"))
        await reportRead({ step: kind, failed: e.message });
      results.push({ name, error: e.message });
    }
  }
  await send({ action: "open" }).catch(() => {});
  results.push(...others);
  return results;
}
// 재고: 내보내기가 없어 판매점마다 sku-sale-out 화면의 표를 읽어 저장한다.
export async function collectStock(progress, only = [], login = "") {
  // 예전 서버면 화면을 몇 분 읽고 나서 실패하므로 먼저 확인한다
  const probe = await local("/api/stock", { headers: { "X-Temu": "1" } });
  if (probe.status === 404) throw Error("serverOld");
  note("재고 수집 시작 · 판매자 센터 탭 여는 중");
  const { tabId, targets, others } = await openLogin(only, login);
  const results = [];
  for (const name of targets) {
    const n = results.length + 1 + "/" + targets.length;
    progress(n, name);
    note(n + " · " + name + " · 판매점 전환 → 재고 화면 읽기");
    try {
      const { agentStore: ag = {}, ...page } = await send(
        { action: "stock", tabId, target: name },
        15 * 60000,
      );
      note(
        ag.ok
          ? "  agentseller 판매점 전환 확인 · " + ag.current
          : "  agentseller 판매점 전환 실패 · " +
              (ag.current ? "현재 " + ag.current : ag.error || "") +
              (ag.top ? " · 헤더: " + ag.top.slice(0, 200) : ""),
      );
      if (ag.current && !ag.ok) throw Error("agentStore · " + ag.current);
      const res = await local("/api/stock", {
        method: "POST",
        headers: { "X-Temu": "1", "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          ...page,
          storeOk: !!ag.ok || !!page.shopSeen,
        }),
      });
      if (res.status === 404) throw Error("serverOld");
      const data = await res.json();
      if (!res.ok) throw Error(data.error || "save");
      results.push(data);
    } catch (e) {
      note("  " + name + " 실패 · " + e.message);
      results.push({ name, error: e.message });
    }
  }
  await send({ action: "open" }).catch(() => {});
  results.push(...others);
  note(
    "재고 수집 완료 · 성공 " +
      results.filter((r) => !r.error).length +
      " / " +
      results.length,
  );
  return results;
}
