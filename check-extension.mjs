import { sampleWorkbook } from "./fixture.mjs";
import { chromium } from "playwright";
import { resolve } from "node:path";
import { readFile } from "node:fs/promises";
import { parseExcel } from "./src/workbook.js";
import { I18N } from "./src/i18n.js";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { createServer } from "node:http";
import assert from "node:assert/strict";
const visits = [];
const mock = createServer((req, res) => {
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  if (req.url === "/" || req.url === "/main/order-manager/shipping-list")
    visits.push(req.url);
  if (req.url !== "/main/order-manager/shipping-list") return res.end("home");
  res.end(`<button style="position:fixed;right:10px;top:10px;height:40px;width:130px" onclick="menu.hidden=!menu.hidden">100 人关注</button>
 <section id="menu" hidden><span>切换店铺</span><div id="shops"></div></section>
 <script>
 const active=Number(localStorage.shop||0)
 const names=['A','A','Other','B','C']
 names.forEach((name,i)=>{
 const el=document.createElement('div')
 el.style='width:380px;height:54px'
 el.innerHTML=name+([1,2].includes(i)?'<span>半托管</span>':'')+(i===active?'<span>当前登录</span>':'')
 el.onclick=()=>{localStorage.shop=i;location.reload()}
 shops.append(el)
 })
 </script>
 <button onclick="list.hidden=false">全部</button>
 <div hidden id="list"><span>FH12345678<span id="num"></span><script>num.textContent=active</script></span><span>100</span><button onclick="dialogBox.hidden=false">导出列表数据</button></div>
 <div hidden id="dialogBox"><p>共100条数据，确认导出吗？</p><button onclick="document.title='exported'">确认</button></div>`);
});
await new Promise((ok) => mock.listen(0, "127.0.0.1", ok));
const ext = await mkdtemp(resolve(tmpdir(), "temu-test-"));
for (const file of ["manifest.json", "worker.js", "bridge.js"]) {
  const source = await readFile("extension/" + file, "utf8");
  await writeFile(
    resolve(ext, file),
    source.replaceAll(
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
  await page.route("**/api/latest", (r) => r.fulfill({ json: null }));
  await page.route("**/api/chrome", (r) => {
    const { name } = JSON.parse(
      decodeURIComponent(r.request().headers()["x-temu-store"]),
    );
    saved.push(name);
    return r.fulfill({
      json: {
        name,
        file: name + ".xlsx",
        ...parseExcel(sampleWorkbook(), I18N.ko),
      },
    });
  });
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
  await page
    .getByRole("button", { name: "다운로드 + SKC·SKU 매칭", exact: true })
    .click();
  await popup;
  await page.getByText(/3개 판매점 수집 완료/).waitFor({ timeout: 40000 });
  assert.deepEqual(saved, ["B", "C", "A"]);
  assert.deepEqual(details, ["B", "C", "A"]);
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
