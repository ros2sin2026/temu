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
  res.end(`<button onclick="list.hidden=false">全部</button>
 <div hidden id="list"><span>FH123456789</span><span>100</span><button onclick="dialogBox.hidden=false">导出列表数据</button></div>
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
  await page.route("**/api/chrome", async (route) =>
    route.fulfill({
      json: {
        file: "mock.xlsx",
        ...parseExcel(await readFile("2026-12-15.xlsx"), I18N.ko),
      },
    }),
  );
  await page.goto("http://127.0.0.1:4318/");
  await page.getByText(/현재 Chrome/).waitFor({ timeout: 5000 });
  const popup = ctx.waitForEvent("page", { timeout: 7000 });
  await page.getByRole("button", { name: "수집", exact: true }).click();
  await (
    await popup
  ).waitForFunction(() => document.title === "exported", null, {
    timeout: 7000,
  });
  assert.deepEqual(visits, ["/", "/main/order-manager/shipping-list"]);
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
