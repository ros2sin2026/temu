// 수집한 자료를 웹(Cloudflare)에 올린다. npm run sync와 웹 화면의 수집이 함께 쓴다.
// texts: { latest, products, sales, stock } JSON 문자열
export async function upload(texts, { CLOUD_URL, ADMIN_PASSWORD }, log) {
  if (!CLOUD_URL || !ADMIN_PASSWORD)
    throw Error(
      ".env에 CLOUD_URL과 ADMIN_PASSWORD를 적어 주세요(.env.example 참고).",
    );
  const target = new URL(CLOUD_URL);
  if (
    target.protocol !== "https:" &&
    !["localhost", "127.0.0.1"].includes(target.hostname)
  )
    throw Error("CLOUD_URL은 https:// 주소여야 합니다.");
  // 빈 자료로 웹의 기존 자료를 덮어쓰지 않는다
  if (texts.latest === "null") throw Error("올릴 발송서 수집본이 없습니다.");
  // 발주 권한이 없는 사용자에게는 발송서를 빼고 보낸다
  // stores: 판매점 이름만 / history: 수집 관리를 볼 수 있으면 수집 내역까지
  const { accounts = [] } = JSON.parse(texts.latest);
  const without = (withHistory) =>
    JSON.stringify({
      accounts: accounts.map(({ name, no, login, file, history }) => ({
        name,
        no,
        login,
        file,
        raw: [],
        dup: 0,
        ...(withHistory ? { history } : {}),
      })),
      conflicts: [],
    });
  const data = { ...texts, stores: without(false), history: without(true) };
  const headers = { "X-Temu": "1", "Content-Type": "application/json" };
  const login = await fetch(new URL("/api/login", target), {
    method: "POST",
    headers,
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
      headers: { ...headers, Cookie: cookie },
      body,
      redirect: "error",
    });
    if (!res.ok) throw Error(name + " 올리기 실패 · " + res.status);
    log(name + " · " + Math.ceil(Buffer.byteLength(body) / 1024) + "KB");
  }
}
