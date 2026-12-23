import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome", headless: true });
try {
  const p = await b.newPage();
  p.on("pageerror", (e) => console.log(e.message));
  await p.goto("http://127.0.0.1:4318");
  await p.waitForSelector("tbody .mono", { timeout: 5000 });
  const count = () => p.locator("tbody tr").count();
  assert.equal(await count(), 100);
  await p.locator(".st").first().click();
  assert.ok((await count()) < 100);
  await p.locator("#reset").click();
  await p.locator(".trk").first().click();
  assert.ok((await count()) < 100);
  await p.locator("#reset").click();
  await p.locator("input[type=file]").setInputFiles("2026-12-14.xlsx");
  await p.waitForFunction(
    () => document.querySelectorAll("tbody tr").length === 200,
  );
  await p.getByText("中文", { exact: true }).click();
  await p.getByRole("button", { name: "采集", exact: true }).waitFor();
  await p.getByText("한국어", { exact: true }).click();
  console.log("dashboard OK");
  if (process.argv.includes("--live")) {
    await p.getByRole("button", { name: "수집", exact: true }).click();
    await p.waitForFunction(
      () => !document.querySelector(".pick").disabled,
      null,
      { timeout: 320000 },
    );
    console.log(await p.locator(".drop").innerText());
  }
} finally {
  await b.close();
}
