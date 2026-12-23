const home = "https://seller.kuajingmaihuo.com/";
const shipping = home + "main/order-manager/shipping-list";
async function clickExport() {
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const visible = (e) =>
    e.getClientRects().length && getComputedStyle(e).visibility !== "hidden";
  const find = (selector, label) =>
    [...document.querySelectorAll(selector)].find(
      (e) => visible(e) && e.innerText?.trim() === label,
    );
  async function wait(fn) {
    for (let i = 0; i < 80; i++) {
      const el = fn();
      if (el) return el;
      await sleep(250);
    }
    throw Error("Missing export control");
  }
  const all = await wait(() => find("[role=tab],span,div,li,button", "全部"));
  all.click();
  const button = await wait(() => find("button", "导出列表数据"));
  await wait(() => /FH\d{8,}/.test(document.body.innerText));
  if (
    !find("span,div,input", "100") &&
    ![...document.querySelectorAll("input")].some(
      (e) => visible(e) && e.value === "100",
    )
  ) {
    const size = await wait(() =>
      [
        ...document.querySelectorAll(
          '[class*="pagination" i] [class*="select" i]',
        ),
      ].find(visible),
    );
    size.click();
    (await wait(() => find("[role=option],li,span,div", "100"))).click();
    await wait(
      () => new Set(document.body.innerText.match(/FH\d{8,}/g)).size >= 100,
    );
  }
  button.click();
  await wait(() =>
    /共\s*100\s*条数据[，,]\s*确认导出/.test(document.body.innerText),
  );
  const confirm = await wait(() => find("button", "确认"));
  confirm.click();
  return true;
}
async function run() {
  const tab = await chrome.tabs.create({ url: home });
  let moved = false;
  for (let i = 0; i < 80; i++) {
    await new Promise((resolve) => setTimeout(resolve, 500));
    const state = await chrome.tabs.get(tab.id);
    if (state.status !== "complete") continue;
    const path = state.url?.split(/[?#]/)[0];
    if (path === home || path?.startsWith(home + "main/")) {
      if (path !== shipping && !moved) {
        moved = true;
        await chrome.tabs.update(tab.id, { url: shipping });
        continue;
      }
    } else moved = false;
    if (path === shipping) {
      const [result] = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: clickExport,
      });
      return result.result;
    }
  }
  return false;
}
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (msg !== "collect" || sender.origin !== "http://127.0.0.1:4318") return;
  run().then(reply, () => reply(false));
  return true;
});
