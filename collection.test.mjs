import { sampleWorkbook } from "./fixture.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright";
import { exportList } from "./browser.mjs";
import { parseExcel } from "./src/workbook.js";
import { fromSheet } from "./src/model.js";
import { I18N } from "./src/i18n.js";
test("invalid and duplicate rows", () => {
  const row = ["FH1", "2026-12-02", "已收货", null, "南海"];
  assert.throws(() => fromSheet([row], I18N.ko));
  assert.equal(
    fromSheet(
      [
        ["发货单号", "发货单创建时间", "发货单状态", "物流单号", "收货仓库"],
        row,
        row,
      ],
      I18N.ko,
    ).dup,
    1,
  );
});
test("export and parse a 100-row workbook on a mock seller page", async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const page = await b.newPage();
    page.setDefaultTimeout(3000);
    page.on("pageerror", (e) => console.log(e.message));
    await page.route("https://example.test/**", (route) =>
      route.request().url().endsWith("xlsx")
        ? route.fulfill({
            body: sampleWorkbook(),
            headers: {
              "Content-Disposition": "attachment; filename=test.xlsx",
            },
          })
        : route.fulfill({
            contentType: "text/html; charset=utf-8",
            body: `<button onclick="list.hidden=false">全部</button>
 <div hidden id="list"><span>FH123456789</span><span>100</span><button onclick="dialogBox.hidden=false">导出列表数据</button></div>
 <div hidden id="dialogBox"><p>共100条数据，确认导出吗？</p><button onclick="location.href='/test.xlsx'">确认</button></div>`,
          }),
    );
    await page.goto("https://example.test/");
    const file = await exportList(page, 3000);
    const data = parseExcel(await readFile(await file.path()), I18N.ko);
    assert.equal(data.raw.length, 100);
  } finally {
    await b.close();
  }
});

import { openShipping, home, shipping } from "./browser.mjs";
test("open seller home before shipping list", async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const ctx = await b.newContext();
    const visits = [];
    await ctx.route(home + "**", (route) => {
      if (route.request().isNavigationRequest())
        visits.push(route.request().url());
      return route.fulfill({ contentType: "text/html", body: "ok" });
    });
    const page = await openShipping(ctx);
    assert.equal(page.url(), shipping);
    assert.deepEqual(visits, [
      "https://seller.kuajingmaihuo.com/",
      "https://seller.kuajingmaihuo.com/main/order-manager/shipping-list",
    ]);
  } finally {
    await b.close();
  }
});
