// 관리자 센터에서 만드는 조회 사용자. KV에 권한(user:아이디)과 비밀번호 해시(pass:아이디)를 따로 둔다.
// 따로 두면 권한과 비밀번호를 잇달아 바꿔도 서로 덮어쓰지 않는다.
// 앞의 다섯 개는 메뉴(서버가 자료를 막는다), 뒤의 세 개는 기능이다
export const VIEWS = [
  "orders",
  "inventory",
  "products",
  "sales",
  "issues",
  "accounts",
  "collection",
  "export",
];
const cleanLang = (lang) => (lang === "zh" ? "zh" : "ko");
const ID = /^[a-z0-9][a-z0-9._-]{2,31}$/;
const ITERATIONS = 50000;
export const MIN_PASSWORD = 8;

const hex = (bytes) =>
  [...new Uint8Array(bytes)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
const unhex = (text) =>
  Uint8Array.from(text.match(/../g), (x) => parseInt(x, 16));
const randomHex = (n) => hex(crypto.getRandomValues(new Uint8Array(n)));

async function derive(password, salt, iterations) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  return hex(
    await crypto.subtle.deriveBits(
      { name: "PBKDF2", hash: "SHA-256", salt: unhex(salt), iterations },
      key,
      256,
    ),
  );
}
const cleanViews = (views) => VIEWS.filter((v) => views.includes(v));
const goodPassword = (p) =>
  typeof p === "string" && p.length >= MIN_PASSWORD && p.length <= 200;
export const normalId = (id) =>
  typeof id === "string" ? id.trim().toLowerCase() : "";

async function savePassword(env, id, password) {
  const salt = randomHex(16);
  await env.DATA.put(
    "pass:" + id,
    JSON.stringify({
      salt,
      iterations: ITERATIONS,
      hash: await derive(password, salt, ITERATIONS),
    }),
  );
}
const saveUser = (env, id, user) =>
  env.DATA.put("user:" + id, JSON.stringify(user), { metadata: user });
const read = async (env, key) => {
  const text = await env.DATA.get(key);
  return text ? JSON.parse(text) : null;
};

// 맞으면 세션에 넣을 표식(비밀번호를 바꾸면 달라진다), 아니면 null
export async function checkUser(env, id, password) {
  const pass = ID.test(id) ? await read(env, "pass:" + id) : null;
  // 없는 아이디도 같은 계산을 해서 응답 시간으로 아이디가 드러나지 않게 한다
  const hash = await derive(
    password,
    pass?.salt || "00".repeat(16),
    pass?.iterations || ITERATIONS,
  );
  if (!pass) return null;
  let diff = 0;
  for (let i = 0; i < hash.length; i++)
    diff |= hash.charCodeAt(i) ^ pass.hash.charCodeAt(i);
  if (diff) return null;
  const user = await read(env, "user:" + id);
  return user?.active ? pass.salt : null;
}
export async function sessionUser(env, id, stamp) {
  const [user, pass] = await Promise.all([
    read(env, "user:" + id),
    read(env, "pass:" + id),
  ]);
  if (!user?.active || !pass || pass.salt !== stamp) return null;
  return {
    role: "viewer",
    id,
    views: cleanViews(user.views),
    lang: cleanLang(user.lang),
    langOnly: user.langOnly === true, // 정해 준 언어로만 보기
  };
}

// 관리자만 부른다. path: "" 또는 "/아이디"
export async function usersApi(request, env, path, json) {
  const method = request.method;
  if (!path && method === "GET") {
    const users = [];
    let cursor;
    do {
      const page = await env.DATA.list({ prefix: "user:", cursor });
      for (const k of page.keys)
        users.push({ id: k.name.slice(5), ...k.metadata });
      cursor = page.list_complete ? null : page.cursor;
    } while (cursor);
    return json(200, { users });
  }
  let body = {};
  if (method === "POST" || method === "PATCH")
    try {
      body = JSON.parse((await request.text()).slice(0, 4000)) || {};
    } catch {
      return json(400, { error: "body" });
    }
  if (!path && method === "POST") {
    const id = normalId(body.id);
    if (!ID.test(id)) return json(400, { error: "id" });
    if (!goodPassword(body.password)) return json(400, { error: "password" });
    if (!Array.isArray(body.views)) return json(400, { error: "views" });
    if (id === "admin" || (await env.DATA.get("user:" + id)))
      return json(409, { error: "exists" });
    const user = {
      views: cleanViews(body.views),
      active: true,
      lang: cleanLang(body.lang),
      langOnly: body.langOnly === true,
    };
    await savePassword(env, id, body.password);
    await saveUser(env, id, user);
    return json(201, { id, ...user });
  }
  const id = path.slice(1);
  if (!path || !ID.test(id)) return json(404, { error: "none" });
  if (method === "DELETE") {
    await Promise.all([
      env.DATA.delete("user:" + id),
      env.DATA.delete("pass:" + id),
    ]);
    return json(200, {});
  }
  if (method !== "PATCH") return json(405, {});
  if (!(await env.DATA.get("user:" + id))) return json(404, { error: "none" });
  if ("password" in body) {
    if (!goodPassword(body.password)) return json(400, { error: "password" });
    await savePassword(env, id, body.password);
    return json(200, { id });
  }
  if (!Array.isArray(body.views) || typeof body.active !== "boolean")
    return json(400, { error: "views" });
  const user = {
    views: cleanViews(body.views),
    active: body.active,
    lang: cleanLang(body.lang),
    langOnly: body.langOnly === true,
  };
  await saveUser(env, id, user);
  return json(200, { id, ...user });
}
