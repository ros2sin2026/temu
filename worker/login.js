// 로컬 서버와 Cloudflare가 함께 쓰는 로그인 페이지
export const LOGIN_PAGE = `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>로그인 - Temu 판매 관리</title>
<style>
:root { --bg:#e9eef6; --card:#fff; --fg:#14233d; --muted:#54637c; --line:#c5d0e0; --btn:#17305a; --btnfg:#fff; --err:#b3261e; color-scheme: light dark }
@media (prefers-color-scheme: dark) { :root { --bg:#0f1a2d; --card:#1a2740; --fg:#e8eef8; --muted:#a3b2ca; --line:#3a4b69; --btn:#ffd561; --btnfg:#14233d; --err:#ffb0a8 } }
* { box-sizing:border-box }
body { margin:0; min-height:100vh; display:grid; place-items:center; padding:24px; background:var(--bg); color:var(--fg); font:15px/1.5 "Pretendard Variable",Pretendard,"Apple SD Gothic Neo","Malgun Gothic",system-ui,sans-serif }
main { width:100%; max-width:380px }
.foam { display:flex; gap:3px; height:34px; margin-bottom:-6px; padding:0 18px }
.foam i { border-radius:9px 9px 0 0 }
form { background:var(--card); border-radius:18px; padding:30px 28px 28px; display:grid; gap:16px; position:relative }
h1 { font-size:24px; line-height:1.3; letter-spacing:-.02em; margin:0 0 4px }
label { display:grid; gap:6px; font-weight:600; font-size:14px }
input { font:inherit; font-weight:400; width:100%; padding:11px 13px; color:var(--fg); background:transparent; border:1px solid var(--line); border-radius:9px }
input:focus-visible, button:focus-visible { outline:3px solid #ffd561; outline-offset:1px }
button { font:inherit; font-weight:700; padding:12px; margin-top:4px; border:0; border-radius:9px; color:var(--btnfg); background:var(--btn); cursor:pointer }
button:disabled { opacity:.6 }
p { margin:0; color:var(--err); font-size:14px }
p:empty { display:none }
</style>
</head>
<body>
<main>
<div class="foam" aria-hidden="true"><i style="flex:3;background:#ffd561"></i><i style="flex:2;background:#8fb8f5"></i><i style="flex:1;background:#f2a3c4"></i><i style="flex:4;background:#7fd0b3"></i></div>
<form>
<h1 data-t="title">Temu 판매 관리</h1>
<label><span data-t="id">아이디</span><input name="id" autocomplete="username" autocapitalize="none" required autofocus></label>
<label><span data-t="pw">비밀번호</span><input name="password" type="password" autocomplete="current-password" required></label>
<p role="alert"></p>
<button data-t="go">로그인</button>
</form>
</main>
<script>
// 중국어 브라우저에서는 중국어로 보여 준다
const zh = /^zh/i.test(navigator.language);
const text = zh
  ? { id: "账号", pw: "密码", title: "Temu 销售管理", go: "登录", 401: "账号或密码不正确。", 429: "登录尝试过多，请 1 分钟后再试。", 503: "尚未设置管理员密码，请查看 README 的登录设置。", other: "登录失败，请稍后重试。", net: "无法连接服务器。" }
  : { 401: "아이디 또는 비밀번호가 맞지 않습니다.", 429: "로그인 시도가 많았습니다. 1분 뒤 다시 시도하세요.", 503: "관리자 비밀번호가 설정되지 않았습니다. README의 로그인 설정을 확인하세요.", other: "로그인하지 못했습니다. 서버를 다시 시작한 뒤 시도하세요.", net: "서버에 연결할 수 없습니다." };
if (zh) {
  document.documentElement.lang = "zh-CN";
  document.title = "登录 - " + text.title;
  for (const el of document.querySelectorAll("[data-t]")) el.textContent = text[el.dataset.t];
}
const form = document.querySelector("form"), out = document.querySelector("p"), btn = document.querySelector("button");
form.addEventListener("submit", async (e) => {
  e.preventDefault();
  btn.disabled = true;
  out.textContent = "";
  try {
    const res = await fetch("/api/login", {
      method: "POST",
      headers: { "X-Temu": "1", "Content-Type": "application/json" },
      body: JSON.stringify({ id: form.elements.id.value.trim(), password: form.elements.password.value }),
    });
    if (res.ok) return location.replace("/");
    out.textContent = text[res.status] || text.other;
  } catch {
    out.textContent = text.net;
  }
  btn.disabled = false;
});
</script>
</body>
</html>`;
