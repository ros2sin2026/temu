import { sampleWorkbook } from "./fixture.mjs";
import { chromium } from "playwright";
import { resolve } from "node:path";
import { readFile } from "node:fs/promises";
import { parseExcel } from "./src/workbook.js";
import { I18N } from "./src/i18n.js";
import { matchLogin, registerLogin } from "./src/accounts.js";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { createServer } from "node:http";
import assert from "node:assert/strict";
const visits = [];
const mock = createServer((req, res) => {
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  if (req.url === "/" || req.url === "/main/order-manager/shipping-list")
    visits.push(req.url);
  // 로그인 화면: 8초 뒤 세 번째 ID로 로그인되고, 목록이 아닌 홈으로 간다
  if (req.url === "/login")
    return res.end(`<script>setTimeout(()=>{
      localStorage.removeItem('out');localStorage.login=localStorage.next;localStorage.shop=0;location='/'
    },8000)</script>login`);
  if (req.url !== "/main/order-manager/shipping-list") return res.end("home");
  res.end(`<button style="position:fixed;right:10px;top:10px;height:40px;width:130px" onclick="menu.hidden=!menu.hidden">100 人关注</button>
 <section id="menu" hidden><span>切换店铺</span><div id="shops"></div></section>
 <script>
 const active=Number(localStorage.shop||0)
 if(localStorage.out){menu.remove();setTimeout(()=>{location='/login'},700);throw Error('logged out')}
 const second=!!localStorage.login
 if(localStorage.login==='third'){
   // 판매점이 하나뿐인 ID: 切换店铺가 없고 이름이 오른쪽 위와 메뉴 안에 보인다
   document.querySelector('button').innerHTML='<span style="display:block">F shop</span><span style="display:block">58 人关注</span>'
   menu.style='position:fixed;top:100px;right:10px;width:420px'
   menu.innerHTML='<span>F shop</span><div><span>58</span> 人关注</div><div>账户管理</div><div>退出登录</div><div id="shops"></div>'
 }
 const names=localStorage.login==='semi'?['G<span>半托管</span>']:localStorage.login==='third'?[]:second?['D','E']:['A','A','Other','B','C']
 names.forEach((name,i)=>{
 const el=document.createElement('div')
 el.style='width:380px;height:54px'
 el.innerHTML=name+(!second&&[1,2].includes(i)?'<span>半托管</span>':'')+(i===active?'<span>当前登录</span>':'')
 el.onclick=()=>{localStorage.shop=i;location.reload()}
 shops.append(el)
 })
 </script>
 <button onclick="list.hidden=false">全部</button>
 <div hidden id="list"><span>FH12345678<span id="num"></span><script>let at=1;const fill=()=>{num.textContent=active+(second?5:0)+(at>1?String(at):'');const n=Math.min(250-(at-1)*100,100);ask.textContent='共'+n+'条数据，确认导出吗？';nextPage.className='PGT_next'+(at===3?' PGT_disabled':'')}</script></span><span>100</span><button onclick="dialogBox.hidden=false">导出列表数据</button><p>共有 250 条</p><ul class="PGT_pager"><li>1</li><li onclick="at=2;setTimeout(fill,300)">2</li><li id="nextPage" class="PGT_next" onclick="if(at<3){at++;setTimeout(fill,300)}">&gt;</li></ul></div>
 <div hidden id="dialogBox"><p id="ask"></p><button onclick="document.title='exported';dialogBox.hidden=true">确认</button></div><script>fill()</script>`);
});
await new Promise((ok) => mock.listen(0, "127.0.0.1", ok));
const ext = await mkdtemp(resolve(tmpdir(), "temu-test-"));
for (const file of ["manifest.json", "worker.js", "bridge.js"]) {
  const source = await readFile("extension/" + file, "utf8");
  await writeFile(
    resolve(ext, file),
    source
      .replace("openTries = 100", "openTries = 15")
      .replaceAll(
        "https://seller.kuajingmaihuo.com",
        "http://127.0.0.1" +
          (file === "worker.js" ? ":" + mock.address().port : ""),
      ),
  );
}
const ctx = await chromium.launchPersistentContext("", {
  channel: "chromium",
  executablePath: process.env.CHROMIUM_PATH,
  headless: true,
  args: ["--disable-extensions-except=" + ext, "--load-extension=" + ext],
});
try {
  const page = ctx.pages()[0];
  const saved = [];
  const exported = []; // [페이지, 건수]
  await page.route("**/api/latest", (r) => r.fulfill({ json: null }));
  await page.route("**/api/chrome", (r) => {
    const { name, page, count } = JSON.parse(
      decodeURIComponent(r.request().headers()["x-temu-store"]),
    );
    saved.push(name);
    exported.push([page, count]);
    const book = parseExcel(sampleWorkbook(), I18N.ko);
    // 페이지마다 다른 발송서
    if (page > 1) for (const x of book.raw) x[0] += "0" + page;
    return r.fulfill({
      json: {
        name,
        file: name + ".xlsx",
        ...book,
        raw: book.raw.slice(0, count),
      },
    });
  });
  // 수집이 끝나면 자동 싱크를 부른다. 시험 자료가 실제 웹에 올라가지 않게 막는다
  const synced = [];
  await page.route("**/api/sync", (r) => {
    if (r.request().method() === "POST")
      synced.push(r.request().postDataJSON().login);
    return r.fulfill({ json: { ready: true, off: [], ok: true } });
  });
  // 로그인 ID 등록과 확인: 실제 규칙을 쓰되 account 폴더에는 쓰지 않는다
  const logins = [];
  const rule = (route, job) => {
    try {
      return route.fulfill({ json: job(route.request().postDataJSON()) });
    } catch (e) {
      return route.fulfill({ status: 422, json: { error: e.message } });
    }
  };
  await page.route("**/api/accounts", (r) =>
    rule(r, (body) => {
      if (!body) return logins;
      const login = registerLogin(logins, body.id, body.names);
      logins.push(login);
      return login;
    }),
  );
  await page.route("**/api/accounts/check", (r) =>
    rule(r, ({ names }) => ({ id: matchLogin(logins, names).id })),
  );
  const reports = [];
  await page.route("**/api/accounts/diag", (r) => {
    reports.push(r.request().postDataJSON());
    return r.fulfill({ json: {} });
  });
  const register = async (id, count) => {
    await page.getByLabel("로그인 ID", { exact: true }).fill(id);
    await page
      .getByRole("button", { name: "현재 로그인된 판매점 읽기" })
      .click();
    await page
      .getByText(`${id}(으)로 등록할 판매점 ${count}개가 맞는지 확인하세요.`)
      .waitFor({ timeout: 20000 });
    // 다 읽으면 판매자 센터가 아니라 앱 탭이 앞에 있어야 한다
    const front = await ctx
      .serviceWorkers()[0]
      .evaluate(async () =>
        (await chrome.tabs.query({ active: true })).map((t) => t.url),
      );
    assert.ok(front.some((u) => u.startsWith("http://127.0.0.1:4318/")));
    await page.getByRole("button", { name: "등록", exact: true }).click();
    await page.getByText(`로그인 ID ${id} 등록 완료`).waitFor();
  };
  // 수집마다 발송서 목록 화면에서 읽은 상품 정보를 따로 보낸다
  const details = [];
  await page.route("**/api/details", (r) => {
    details.push(JSON.parse(r.request().postData()).name);
    return r.fulfill({ json: { rows: 0, saved: false } });
  });
  const login = await ctx.request.post("http://127.0.0.1:4318/api/login", {
    headers: { "X-Temu": "1" },
    data: { id: "admin", password: process.env.ADMIN_PASSWORD || "" },
  });
  assert.ok(login.ok(), "ADMIN_PASSWORD를 확인하세요");
  await page.goto("http://127.0.0.1:4318/");
  await page.locator(".side .collects .nav", { hasText: "발주 수집" }).click();
  await page.getByText(/현재 Chrome · 자동 수집/).waitFor({ timeout: 5000 });
  const popup = ctx.waitForEvent("page", { timeout: 7000 });
  await register("100", 3);
  await popup;
  await page
    .getByRole("button", { name: "다운로드 + SKC·SKU 매칭", exact: true })
    .click();
  await page.getByText(/3개 판매점 수집 완료/).waitFor({ timeout: 40000 });
  assert.deepEqual(saved, ["B", "C", "A"]);
  assert.deepEqual(details, ["B", "C", "A"]);
  await page.getByText(/웹에 올림/).waitFor();
  assert.deepEqual(synced, ["100"]);
  await page.locator(".side .tab").first().click();
  assert.equal(await page.locator("tbody tr").count(), 300);
  await page.locator(".side .collects .nav", { hasText: "발주 수집" }).click();
  const worker = ctx.serviceWorkers()[0];
  const ids = await worker.evaluate(async () =>
    (await chrome.tabs.query({})).map((t) => t.windowId),
  );
  assert.equal(new Set(ids).size, 1);
  assert.deepEqual(visits.slice(0, 2), [
    "/",
    "/main/order-manager/shipping-list",
  ]);
  // 두 번째 수집은 이미 열린 판매자 센터 탭을 다시 쓴다(새 탭 없음)
  const opened = ctx.pages().length;
  await page
    .getByRole("button", { name: "다운로드 + SKC·SKU 매칭", exact: true })
    .click();
  for (let i = 0; i < 160 && saved.length < 6; i++)
    await page.waitForTimeout(250);
  assert.deepEqual(saved.slice(3), ["B", "C", "A"]);
  assert.equal(ctx.pages().length, opened);
  // 다른 ID(판매점 2개)로 로그인: 등록 전에는 수집하지 않고, 등록하면 그 판매점만 수집한다
  const seller = ctx
    .pages()
    .find((t) => t.url().includes(":" + mock.address().port));
  const only = page.getByRole("button", { name: "다운로드만", exact: true });
  await only.click({ trial: true }); // 앞의 수집이 끝날 때까지 기다린다
  await seller.evaluate(() => {
    localStorage.login = "second";
    localStorage.shop = 0;
  });
  // 탭을 새로고침하지 않아도 앱이 새로 열어 지금 로그인된 ID를 읽어야 한다
  await only.click();
  await page
    .getByText(/등록되지 않은 로그인입니다/)
    .waitFor({ timeout: 20000 });
  assert.equal(saved.length, 6);
  await register("200", 2);
  assert.deepEqual(
    logins[1].stores.map((s) => s.no),
    [4, 5],
  );
  // 계정1 폴더에서는 다른 ID가 로그인돼 있으므로 수집하지 않는다
  await only.click();
  await page.getByText(/이 계정의 ID가 아니라서/).waitFor({ timeout: 20000 });
  assert.equal(saved.length, 6);
  const folders = page.locator(".side .collectlogin");
  assert.deepEqual(await folders.locator(".navhead").allTextContents(), [
    "계정1(100)",
    "계정2(200)",
  ]);
  // 계정1의 일괄 수집: 로그인이 다르면 첫 항목에서 멈추고 나머지는 실행하지 않는다
  await folders.nth(0).getByText("일괄 수집").click();
  await page.getByRole("button", { name: /일괄 수집 · 판매점 3개/ }).click();
  await page.getByText("실행 안 함").first().waitFor({ timeout: 20000 });
  assert.equal(await page.getByText("실행 안 함").count(), 6); // 상품은 기본 해제
  assert.equal(saved.length, 6);
  // 계정2의 일괄 수집: 재고가 실패해도 앞뒤 항목은 따로 끝나고 체크한 것만 수집한다
  await folders.nth(1).getByText("일괄 수집").click();
  for (const name of [
    "상품 수집",
    "매출 수집",
    "반품 수집",
    "이상 수집",
    "검사결과 수집",
    "품질 수집",
  ])
    await page.getByRole("checkbox", { name }).uncheck();
  await page.getByRole("checkbox", { name: /D$/ }).uncheck();
  await page.route("**/api/stock", (r) => r.fulfill({ status: 404, json: {} }));
  await page
    .getByRole("button", { name: /2개 항목 일괄 수집 · 판매점 1개/ })
    .click();
  await page.getByText("확인 필요").waitFor({ timeout: 40000 });
  assert.deepEqual(await page.locator(".batchlog .state").allTextContents(), [
    "완료",
    "수집 내역 없음",
    "수집 내역 없음",
    "확인 필요",
    ...Array(4).fill("수집 내역 없음"),
  ]);
  // 항목마다 끝난 날짜와 시각이 나온다
  const times = await page.locator(".batchlog .at").allTextContents();
  for (const i of [0, 3]) assert.match(times[i], /^\d{4}-\d\d-\d\d \d\d:\d\d$/);
  assert.deepEqual(times.slice(1, 3), ["", ""]);
  assert.deepEqual(times.slice(4), ["", "", "", ""]);
  assert.deepEqual(saved.slice(6), ["E"]);
  await folders.nth(1).getByText("발주 수집").click();
  await only.click();
  await page.getByText(/2개 판매점 수집 완료/).waitFor({ timeout: 40000 });
  assert.deepEqual(saved.slice(7), ["D", "E"]);
  // 왼쪽 목록은 로그인 ID별로 묶인다
  assert.deepEqual(
    await page.locator(".side .loginbox .navhead").allTextContents(),
    ["계정1(100)3", "계정2(200)2"],
  );
  assert.deepEqual(
    await page
      .locator(".side .accts")
      .nth(1)
      .locator(".alias")
      .allTextContents(),
    ["2-1", "2-2"],
  );
  // 읽는 도중 로그인: 목록이 잠깐 열렸다가 로그인 화면으로 넘어가도, 로그인할 때까지 기다려 읽는다
  await seller.evaluate(() => {
    localStorage.out = 1;
    localStorage.next = "third";
  });
  await register("300", 1);
  assert.deepEqual(logins[2].stores, [{ no: 6, name: "F shop" }]);
  // 판매점이 하나뿐인 ID도 수집까지 된다
  const before = saved.length;
  await folders.nth(2).getByText("발주 수집").click();
  // 페이지 수: 기본은 1이고, 늘리면 마지막 페이지(250건이라 3페이지)까지만 받는다
  const pages = page.getByRole("spinbutton", { name: "페이지 수" });
  assert.equal(await pages.inputValue(), "1");
  assert.ok(exported.every(([n]) => n === 1));
  await pages.fill("4");
  await only.click();
  await page
    .getByText(/1개 판매점 수집 완료 · 받은 발송서 250건/)
    .waitFor({ timeout: 40000 });
  assert.deepEqual(saved.slice(before), ["F shop", "F shop", "F shop"]);
  assert.deepEqual(exported.slice(before), [
    [1, 100],
    [2, 100],
    [3, 50],
  ]);
  // 半托管 판매점뿐인 ID는 이유를 알려 준다
  await seller.evaluate(() => {
    localStorage.login = "semi";
  });
  await page.getByLabel("로그인 ID", { exact: true }).fill("400");
  await page.getByRole("button", { name: "현재 로그인된 판매점 읽기" }).click();
  await page.getByText(/모두 半托管이라/).waitFor({ timeout: 20000 });
  // 읽기 결과와 실패한 화면의 구조가 기록된다
  assert.deepEqual(reports[0].names, ["A", "B", "C"]);
  assert.match(reports.at(-1).failed, /^semi · G/);
  assert.ok(reports.at(-1).shape.right.length);
  console.log("Extension OK", visits);
} catch (e) {
  for (const tab of ctx.pages())
    console.log(
      tab.url().split("?")[0],
      await tab.title(),
      (await tab.locator("body").innerText()).slice(0, 60),
    );
  throw e;
} finally {
  await ctx.close();
  mock.close();
  await rm(ext, { recursive: true });
}
