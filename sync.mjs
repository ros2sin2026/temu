// 이 PC에서 수집한 자료를 Cloudflare에 올린다(관리자 비밀번호 필요).
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";

const { CLOUD_URL, ADMIN_PASSWORD } = process.env;
if (!CLOUD_URL || !ADMIN_PASSWORD) {
  console.error(
    ".env에 CLOUD_URL과 ADMIN_PASSWORD를 적어 주세요(.env.example 참고).",
  );
  process.exit(1);
}
const target = new URL(CLOUD_URL);
if (
  target.protocol !== "https:" &&
  !["localhost", "127.0.0.1"].includes(target.hostname)
) {
  console.error("CLOUD_URL은 https:// 주소여야 합니다.");
  process.exit(1);
}
const headers = { "X-Temu": "1" };

// 평소 쓰는 서버(4318)와 별개로 잠깐 띄워 collections를 읽는다
const port = 4398;
const local = "http://127.0.0.1:" + port;
const server = spawn(
  process.execPath,
  [fileURLToPath(new URL("server.mjs", import.meta.url))],
  {
    env: { ...process.env, PORT: String(port) },
    stdio: ["ignore", "ignore", "inherit"],
  },
);
try {
  const data = {};
  for (const name of ["latest", "products", "sales", "stock"]) {
    let res;
    for (let i = 0; !res; i++) {
      if (server.exitCode !== null || i > 50)
        throw Error("로컬 서버를 띄우지 못했습니다.");
      res = await fetch(local + "/api/" + name, { headers }).catch(() => null);
      if (!res) await delay(200);
    }
    if (!res.ok) throw Error("로컬 자료 읽기 실패 · " + name);
    data[name] = await res.text();
  }
  // 발주 권한이 없는 사용자에게는 발송서를 빼고 보낸다
  // stores: 판매점 이름만 / history: 수집 관리를 볼 수 있으면 수집 내역까지
  const { accounts = [] } = JSON.parse(data.latest) || {};
  const without = (withHistory) =>
    JSON.stringify({
      accounts: accounts.map(({ name, file, history }) => ({
        name,
        file,
        raw: [],
        dup: 0,
        ...(withHistory ? { history } : {}),
      })),
      conflicts: [],
    });
  data.stores = without(false);
  data.history = without(true);
  // 빈 자료로 웹의 기존 자료를 덮어쓰지 않는다
  if (data.latest === "null") throw Error("올릴 발송서 수집본이 없습니다.");
  const login = await fetch(new URL("/api/login", target), {
    method: "POST",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({ id: "admin", password: ADMIN_PASSWORD }),
    redirect: "error",
  });
  if (!login.ok)
    throw Error(
      "로그인 실패 · " +
        login.status +
        (login.status === 401 ? " · ADMIN_PASSWORD를 확인하세요" : ""),
    );
  const cookie = login.headers.get("set-cookie").split(";")[0];
  for (const [name, body] of Object.entries(data)) {
    const res = await fetch(new URL("/api/" + name, target), {
      method: "PUT",
      headers: {
        ...headers,
        Cookie: cookie,
        "Content-Type": "application/json",
      },
      body,
      redirect: "error",
    });
    if (!res.ok) throw Error(name + " 올리기 실패 · " + res.status);
    console.log(
      name + " · " + Math.ceil(Buffer.byteLength(body) / 1024) + "KB",
    );
  }
  console.log("동기화 완료 · 웹 화면에는 1분쯤 뒤에 보일 수 있습니다.");
} catch (e) {
  console.error("동기화 실패 · " + e.message);
  process.exitCode = 1;
} finally {
  server.kill();
}
