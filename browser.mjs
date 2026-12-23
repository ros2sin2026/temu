import { chromium } from "playwright";
import { homedir } from "node:os";
import { join } from "node:path";
export const home = "https://seller.kuajingmaihuo.com/";
export const shipping = home + "main/order-manager/shipping-list";

export async function openShipping(ctx) {
  const page = ctx.pages()[0] || (await ctx.newPage());
  await page.goto(home, { waitUntil: "domcontentloaded", timeout: 60000 });
  const deadline = Date.now() + 180000;
  const visited = new Set();
  while (Date.now() < deadline) {
    if (!ctx.pages().length) throw Error("Chrome closed");
    for (const tab of ctx.pages()) {
      const path = tab.url().split(/[?#]/)[0];
      if (path === shipping) return tab;
      if (path !== home && !path.startsWith(home + "main/")) {
        visited.delete(tab);
        continue;
      }
      if (!visited.has(tab)) {
        visited.add(tab);
        await tab.goto(shipping, { waitUntil: "domcontentloaded" });
        if (tab.url().split(/[?#]/)[0] === shipping) return tab;
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw Error("Sign in required");
}
export async function launch() {
  return chromium.launchPersistentContext(
    join(homedir(), ".local/share/temu-shipping/chrome"),
    {
      channel: "chrome",
      headless: false,
      acceptDownloads: true,
      viewport: null,
    },
  );
}

export async function exportList(page, loginTimeout = 180000) {
  const all = page
    .getByText("全部", { exact: true })
    .filter({ visible: true })
    .first();
  await all.click({ timeout: loginTimeout });
  const button = page.getByRole("button", {
    name: "导出列表数据",
    exact: true,
  });
  await button.waitFor();
  // The export button appears before the first page finishes loading.
  await page
    .getByText(/^FH\d{8,}$/)
    .first()
    .waitFor();
  const size = page.getByText("100", { exact: true }).filter({ visible: true });
  if (
    !(await size.count()) &&
    !(await page.locator('input[value="100"]:visible').count())
  ) {
    const picker = page
      .locator('[class*="pagination" i] [class*="select" i]')
      .first();
    await picker.click({ timeout: 5000 });
    await page
      .getByText("100", { exact: true })
      .last()
      .click({ timeout: 5000 });
    await page.waitForFunction(
      () => new Set(document.body.innerText.match(/\bFH\d{8,}/g)).size >= 100,
      null,
      { timeout: 15000 },
    );
  }
  await button.click();
  await page
    .getByText(/共\s*100\s*条数据[，,]\s*确认导出/)
    .waitFor({ timeout: 5000 });
  const [download] = await Promise.all([
    page.waitForEvent("download", { timeout: 60000 }),
    page
      .getByRole("button", { name: "确认", exact: true })
      .click({ timeout: 5000 }),
  ]);
  return download;
}
