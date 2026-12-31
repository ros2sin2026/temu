// 이 PC에서 수집한 자료를 Cloudflare에 올린다(관리자 비밀번호 필요).
import { upload } from "./upload.mjs";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";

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
  for (const name of ["latest", "products", "sales", "stock", "issues"]) {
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
  await upload(data, process.env, console.log);
  console.log("동기화 완료 · 웹 화면에는 1분쯤 뒤에 보일 수 있습니다.");
} catch (e) {
  console.error("동기화 실패 · " + e.message);
  process.exitCode = 1;
} finally {
  server.kill();
}
