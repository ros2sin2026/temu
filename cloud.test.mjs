import test from "node:test";
import assert from "node:assert/strict";
import worker from "./worker/index.js";

const setup = (extra = {}) => {
  const kv = new Map();
  let tries = 0;
  const env = {
    ADMIN_PASSWORD: "admin-pass",
    VIEWER_PASSWORD: "viewer-pass",
    ASSETS: { fetch: async () => new Response("page") },
    LOGIN_LIMIT: { limit: async () => ({ success: ++tries <= 10 }) },
    DATA: {
      get: async (k) => kv.get(k) ?? null,
      put: async (k, v) =>
        kv.set(k, typeof v === "string" ? v : new TextDecoder().decode(v)),
      delete: async (k) => kv.delete(k),
    },
    ...extra,
  };
  const call = (path, cookie, init = {}) =>
    worker.fetch(
      new Request("https://app.example" + path, {
        ...init,
        headers: {
          "X-Temu": "1",
          ...(cookie ? { Cookie: cookie } : {}),
          ...init.headers,
        },
      }),
      env,
    );
  const login = async (id, password) => {
    const res = await call("/api/login", null, {
      method: "POST",
      body: JSON.stringify({ id, password }),
    });
    return {
      status: res.status,
      cookie: res.headers.get("Set-Cookie")?.split(";")[0],
    };
  };
  return { env, kv, call, login };
};
const put = { method: "PUT", body: '{"a":1}' };

test("웹: 로그인 전에는 로그인 페이지만 볼 수 있다", async () => {
  const { call } = setup();
  const page = await call("/");
  assert.equal(page.status, 302);
  assert.equal(page.headers.get("Location"), "https://app.example/login");
  assert.equal((await call("/login")).status, 200);
  for (const name of ["latest", "products", "sales", "stock", "me"])
    assert.equal((await call("/api/" + name)).status, 401);
  const fake = "temu_session=" + "a".repeat(64);
  assert.equal((await call("/api/latest", fake)).status, 401);
});
test("웹: 틀린 비밀번호와 모르는 아이디는 로그인되지 않는다", async () => {
  const { login } = setup();
  for (const [id, pw] of [
    ["admin", "wrong"],
    ["admin", "viewer-pass"],
    ["root", "admin-pass"],
    ["admin", undefined],
  ])
    assert.equal((await login(id, pw)).status, 401);
});
test("웹: 로그인 시도가 많으면 막는다", async () => {
  const { login } = setup();
  for (let i = 0; i < 10; i++) await login("admin", "wrong");
  assert.equal((await login("admin", "admin-pass")).status, 429);
});
test("웹: 관리자만 자료를 올리고 조회 사용자는 읽기만 한다", async () => {
  const { call, login, kv } = setup();
  const admin = (await login("admin", "admin-pass")).cookie;
  const viewer = (await login("viewer", "viewer-pass")).cookie;
  assert.equal((await call("/api/latest", viewer, put)).status, 403);
  assert.ok(!kv.has("latest"));
  assert.equal((await call("/api/latest", admin, put)).status, 200);
  assert.deepEqual(await (await call("/api/latest", viewer)).json(), { a: 1 });
  assert.deepEqual(await (await call("/api/me", viewer)).json(), {
    role: "viewer",
  });
});
test("웹: 로그아웃하거나 비밀번호를 바꾸면 다시 로그인해야 한다", async () => {
  const { call, login, env } = setup();
  const one = (await login("admin", "admin-pass")).cookie;
  await call("/api/logout", one, { method: "POST" });
  assert.equal((await call("/api/me", one)).status, 401);
  const two = (await login("admin", "admin-pass")).cookie;
  env.ADMIN_PASSWORD = "changed";
  assert.equal((await call("/api/me", two)).status, 401);
});
test("웹: 다른 사이트에서 온 요청은 거절한다", async () => {
  const { call, login } = setup();
  const { cookie } = await login("admin", "admin-pass");
  const headers = { Origin: "https://evil.example" };
  assert.equal(
    (await call("/api/latest", cookie, { ...put, headers })).status,
    403,
  );
});
test("웹: 비밀번호를 정하지 않은 계정은 쓸 수 없다", async () => {
  const none = setup({ ADMIN_PASSWORD: undefined });
  assert.equal((await none.login("admin", "")).status, 503);
  const noViewer = setup({ VIEWER_PASSWORD: undefined });
  assert.equal((await noViewer.login("viewer", "undefined")).status, 401);
});
