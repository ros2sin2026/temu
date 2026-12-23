import test from "node:test";
import assert from "node:assert/strict";
import worker from "./worker/index.js";

const setup = (extra = {}) => {
  const kv = new Map(),
    meta = new Map();
  let tries = 0;
  const env = {
    ADMIN_PASSWORD: "admin-pass",
    ASSETS: { fetch: async () => new Response("page") },
    LOGIN_LIMIT: { limit: async () => ({ success: ++tries <= 10 }) },
    DATA: {
      get: async (k) => kv.get(k) ?? null,
      put: async (k, v, o) => {
        kv.set(k, typeof v === "string" ? v : new TextDecoder().decode(v));
        meta.set(k, o?.metadata);
      },
      delete: async (k) => kv.delete(k),
      list: async ({ prefix }) => ({
        keys: [...kv.keys()]
          .filter((k) => k.startsWith(prefix))
          .map((name) => ({ name, metadata: meta.get(name) })),
        list_complete: true,
      }),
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
  // 관리자로 로그인해 사용자를 만들고 바꾸는 도우미
  const users = async () => {
    const admin = (await login("admin", "admin-pass")).cookie;
    return (method, path = "", body, cookie = admin) =>
      call("/api/users" + path, cookie, {
        method,
        body: body && JSON.stringify(body),
      });
  };
  return { env, kv, call, login, users };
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
const staff = {
  id: "staff",
  password: "staff-pass",
  views: ["sales"],
  lang: "zh",
};
test("웹: 만든 사용자는 허락한 메뉴만 보고, 올리거나 사용자를 바꿀 수 없다", async () => {
  const { call, login, users, kv } = setup();
  const api = await users();
  for (const k of ["latest", "stores", "history", "products", "sales", "stock"])
    kv.set(k, JSON.stringify({ k }));
  assert.equal((await api("POST", "", staff)).status, 201);
  assert.ok(![...kv.values()].some((v) => v.includes("staff-pass")));
  const { cookie } = await login("Staff ", "staff-pass");
  assert.deepEqual(await (await call("/api/me", cookie)).json(), {
    role: "viewer",
    id: "staff",
    views: ["sales"],
    lang: "zh",
    langOnly: false,
  });
  assert.equal((await call("/api/sales", cookie)).status, 200);
  for (const name of ["products", "stock", "stores", "history"])
    assert.equal((await call("/api/" + name, cookie)).status, 403);
  // 발주 권한이 없으면 발송서 대신 판매점 목록, 수집 관리를 켜면 수집 내역까지만 받는다
  const latest = async () => (await call("/api/latest", cookie)).json();
  assert.deepEqual(await latest(), { k: "stores" });
  await api("PATCH", "/staff", { views: ["collection"], active: true });
  assert.deepEqual(await latest(), { k: "history" });
  await api("PATCH", "/staff", { views: ["orders"], active: true });
  assert.deepEqual(await latest(), { k: "latest" });
  await api("PATCH", "/staff", { views: [], active: true });
  assert.equal((await call("/api/latest", cookie)).status, 403);
  assert.equal((await call("/api/sales", cookie, put)).status, 403);
  for (const [method, path] of [
    ["GET", ""],
    ["POST", ""],
    ["PATCH", "/staff"],
    ["DELETE", "/staff"],
  ])
    assert.equal(
      (await api(method, path, method === "GET" ? undefined : staff, cookie))
        .status,
      403,
    );
});
test("웹: 권한 변경, 사용 중지, 비밀번호 변경, 삭제가 로그인된 사용자에게 적용된다", async () => {
  const { call, login, users } = setup();
  const api = await users();
  await api("POST", "", staff);
  let { cookie } = await login("staff", "staff-pass");
  await api("PATCH", "/staff", { views: ["orders", "bad"], active: true });
  assert.equal((await call("/api/latest", cookie)).status, 200);
  assert.equal((await call("/api/sales", cookie)).status, 403);
  await api("PATCH", "/staff", { views: ["orders"], active: false });
  assert.equal((await call("/api/me", cookie)).status, 401);
  assert.equal((await login("staff", "staff-pass")).status, 401);
  const on = { views: ["orders"], active: true, lang: "zh", langOnly: true };
  await api("PATCH", "/staff", on);
  await api("PATCH", "/staff", { password: "changed-pass" });
  assert.equal((await call("/api/me", cookie)).status, 401);
  assert.equal((await login("staff", "staff-pass")).status, 401);
  ({ cookie } = await login("staff", "changed-pass"));
  assert.equal((await (await call("/api/me", cookie)).json()).langOnly, true);
  assert.deepEqual((await (await api("GET")).json()).users, [
    { id: "staff", ...on },
  ]);
  await api("DELETE", "/staff");
  assert.equal((await call("/api/me", cookie)).status, 401);
});
test("웹: 잘못된 사용자 정보는 저장하지 않는다", async () => {
  const { users } = setup();
  const api = await users();
  await api("POST", "", staff);
  for (const [change, status] of [
    [{}, 409],
    [{ id: "admin" }, 409],
    [{ id: "a:b" }, 400],
    [{ id: "x" }, 400],
    [{ id: "other", password: "short" }, 400],
    [{ id: "other", views: "sales" }, 400],
  ])
    assert.equal(
      (await api("POST", "", { ...staff, ...change })).status,
      status,
    );
  assert.equal(
    (await api("PATCH", "/ghost", { views: [], active: true })).status,
    404,
  );
});
test("웹: 관리자는 자료를 올릴 수 있다", async () => {
  const { call, login } = setup();
  const { cookie } = await login("admin", "admin-pass");
  assert.equal((await call("/api/latest", cookie, put)).status, 200);
  assert.deepEqual(await (await call("/api/latest", cookie)).json(), { a: 1 });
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
});
