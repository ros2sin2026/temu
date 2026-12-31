// Cloudflare용 조회 서버. 수집은 관리자 PC의 server.mjs가 하고, sync.mjs가 결과를 여기로 올린다.
// admin: 모든 조회 + 자료 올리기 + 사용자 관리 / 만든 사용자: 허락한 메뉴만 조회
import { LOGIN_PAGE } from "./login.js";
import { VIEWS, checkUser, normalId, sessionUser, usersApi } from "./users.js";
// 자료마다 필요한 메뉴 권한. stores는 판매점 이름만, history는 여기에 수집 내역을 더한 것이다.
const DATASETS = {
  latest: "orders",
  products: "products",
  sales: "sales",
  stock: "inventory",
  issues: "issues",
  stores: "admin",
  history: "admin",
};
const MAX_BYTES = 24 * 1024 * 1024; // KV 값 하나의 한도는 25MiB
const SESSION_SECONDS = 12 * 3600;
const COOKIE = "temu_session";

const json = (status, data, headers = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      ...headers,
    },
  });
const sha = async (text) =>
  [
    ...new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)),
    ),
  ]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
// 해시끼리 끝까지 비교해 응답 시간으로 내용이 드러나지 않게 한다
async function same(a, b) {
  const [x, y] = await Promise.all([sha(a), sha(b)]);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return diff === 0;
}
const cookie = (value, age) =>
  `${COOKIE}=${value}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Strict`;
const tokenOf = (request) =>
  new RegExp(`(?:^|;\\s*)${COOKIE}=([0-9a-f]{64})(?:;|$)`).exec(
    request.headers.get("Cookie") || "",
  )?.[1];

async function userOf(request, env) {
  const token = tokenOf(request);
  if (!token) return null;
  const session = await env.DATA.get("session:" + token);
  if (!session) return null;
  const [id, stamp] = session.split(":");
  if (id !== "admin") return sessionUser(env, id, stamp);
  // 비밀번호를 바꾸면 예전 로그인은 모두 풀린다
  return env.ADMIN_PASSWORD && stamp === (await sha(env.ADMIN_PASSWORD))
    ? { role: "admin", id, views: VIEWS }
    : null;
}
async function login(request, env) {
  if (!env.ADMIN_PASSWORD) return json(503, {});
  const ip = request.headers.get("CF-Connecting-IP") || "local";
  if (!(await env.LOGIN_LIMIT.limit({ key: ip })).success) return json(429, {});
  let body;
  try {
    body = JSON.parse((await request.text()).slice(0, 2000));
  } catch {
    return json(400, {});
  }
  const id = normalId(body?.id);
  const password = body?.password;
  if (!id || typeof password !== "string" || password.length > 200)
    return json(401, {});
  const stamp =
    id === "admin"
      ? (await same(password, env.ADMIN_PASSWORD)) &&
        (await sha(env.ADMIN_PASSWORD))
      : await checkUser(env, id, password);
  if (!stamp) return json(401, {});
  const token = [...crypto.getRandomValues(new Uint8Array(32))]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  await env.DATA.put("session:" + token, id + ":" + stamp, {
    expirationTtl: SESSION_SECONDS,
  });
  return json(200, { id }, { "Set-Cookie": cookie(token, SESSION_SECONDS) });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const api = url.pathname.startsWith("/api/");
    // 다른 사이트가 로그인된 브라우저를 이용해 요청하는 것을 막는다
    const origin = request.headers.get("Origin");
    if (
      api &&
      (request.headers.get("X-Temu") !== "1" ||
        (origin && origin !== url.origin))
    )
      return json(403, {});
    if (url.pathname === "/api/login" && request.method === "POST")
      return login(request, env);

    const user = await userOf(request, env);
    if (!api) {
      if (url.pathname === "/login")
        return user
          ? Response.redirect(url.origin + "/", 302)
          : new Response(LOGIN_PAGE, {
              headers: {
                "Content-Type": "text/html; charset=utf-8",
                "Cache-Control": "no-store",
                "X-Frame-Options": "DENY",
              },
            });
      if (!user) return Response.redirect(url.origin + "/login", 302);
      const res = await env.ASSETS.fetch(request);
      const out = new Response(res.body, res);
      out.headers.set("Cache-Control", "private, no-cache");
      out.headers.set("X-Frame-Options", "DENY");
      return out;
    }
    if (!user) return json(401, {});

    const name = url.pathname.slice(5);
    if (name === "me" && request.method === "GET") return json(200, user);
    if (name === "logout" && request.method === "POST") {
      await env.DATA.delete("session:" + tokenOf(request));
      return json(200, {}, { "Set-Cookie": cookie("", 0) });
    }
    if (name === "users" || name.startsWith("users/")) {
      if (user.role !== "admin") return json(403, { error: "admin" });
      return usersApi(request, env, name.slice(5), json);
    }
    if (!Object.hasOwn(DATASETS, name)) return json(404, {});
    if (request.method === "GET") {
      let key = name;
      if (DATASETS[name] && !user.views.includes(DATASETS[name])) {
        // 발주 권한이 없어도 다른 메뉴를 그리려면 판매점 이름은 필요하다
        if (name !== "latest" || !user.views.length) return json(403, {});
        key = user.views.includes("collection") ? "history" : "stores";
      }
      const body = await env.DATA.get(key, "stream");
      return new Response(body || (name === "latest" ? "null" : "{}"), {
        headers: {
          "Content-Type": "application/json",
          "Cache-Control": "no-store",
        },
      });
    }
    if (request.method === "PUT") {
      if (user.role !== "admin") return json(403, { error: "admin" });
      const body = await request.arrayBuffer();
      if (!body.byteLength) return json(400, {});
      if (body.byteLength > MAX_BYTES) return json(413, {});
      await env.DATA.put(name, body);
      return json(200, { name, bytes: body.byteLength });
    }
    return json(405, {}, { Allow: "GET, PUT" });
  },
};
