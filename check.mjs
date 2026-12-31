import { sampleWorkbook } from "./fixture.mjs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome", headless: true });
try {
  const p = await b.newPage();
  p.on("pageerror", (e) => console.log(e.message));
  const app = "http://127.0.0.1:" + (process.env.PORT || 4318);
  // 로그인 전: 조회만 되고 수집 관리는 보이지 않으며 서버도 막는다
  await p.goto(app);
  await p.getByRole("link", { name: "관리자 로그인" }).click();
  await p.getByLabel("아이디").fill("admin");
  await p.getByLabel("비밀번호").fill("wrong");
  await p.getByRole("button", { name: "로그인" }).click();
  await p.getByText("아이디 또는 비밀번호가 맞지 않습니다.").waitFor();
  for (const path of ["chrome", "details", "products", "stock", "log"]) {
    const res = await p.request.post(app + "/api/" + path, {
      headers: { "X-Temu": "1", Origin: app },
    });
    assert.equal(res.status(), 401);
  }
  const hidden = await p.request.get(app + "/api/stats", {
    headers: { "X-Temu": "1" },
  });
  assert.equal(hidden.status(), 401);
  await p.goto(app);
  await p.waitForSelector(".topbar .account");
  assert.equal(await p.locator(".statsnav").count(), 0);
  assert.equal(await p.locator(".collects").count(), 0);
  await p.goto(app + "/login");
  await p.getByLabel("아이디").fill("admin");
  await p.getByLabel("비밀번호").fill(process.env.ADMIN_PASSWORD || "");
  await p.getByRole("button", { name: "로그인" }).click();
  await p.waitForSelector(".side .collects");
  console.log("Login OK");
  await p.waitForSelector(".side .tab", { timeout: 5000 });
  const nav = (name) =>
    name === "수집 관리"
      ? p.locator(".side .collects .nav", { hasText: "발주 수집" })
      : p.getByRole("tab", { name, exact: true });
  const tabs = p.locator(".side .tab");
  // 수집본이 누적되므로 건수는 사이드바 숫자를 기준으로 본다
  await tabs.nth(3).waitFor({ timeout: 5000 });
  const sizes = (await tabs.locator(".n").allTextContents()).map(Number);
  assert.equal(sizes[0], sizes[1] + sizes[2] + sizes[3]);
  assert.equal(await tabs.first().getAttribute("aria-current"), "page");
  assert.equal(await tabs.first().locator(".nm").innerText(), "대시보드");
  // 대시보드 도표는 발주 관리 안에 있다(도표 + 표가 한 화면)
  assert.equal(await nav("발주 관리").getAttribute("aria-selected"), "true");
  assert.equal(await p.locator(".panels").count(), 1);
  // 항목 메뉴는 자동으로 펼쳐지지 않고, 화살표로 직접 여닫는다
  assert.equal(await p.locator(".side .acct .items").count(), 0);
  const togs = p.locator(".side .tog");
  await togs.nth(1).click();
  await togs.nth(2).click();
  assert.equal(await p.locator(".side .acct .items").count(), 2);
  assert.equal(await tabs.first().getAttribute("aria-pressed"), "true");
  await p.locator(".side .acct .items").nth(1).getByText("발주 관리").click();
  assert.equal(await tabs.nth(2).getAttribute("aria-pressed"), "true");
  assert.equal(await p.locator("tbody tr").count(), sizes[2]);
  await togs.nth(1).click();
  await togs.nth(2).click();
  assert.equal(await p.locator(".side .acct .items").count(), 0);
  await p.locator(".side .loginbox .navhead").click();
  assert.equal(await tabs.count(), 1);
  await p.locator(".side .loginbox .navhead").click();
  await tabs.first().click();
  assert.equal(await p.locator(".panels").count(), 1);
  await p.waitForSelector("tbody .mono", { timeout: 5000 });
  const count = () => p.locator("tbody tr").count();
  const total = await count();
  assert.equal(total, sizes[0]);
  assert.equal(await tabs.count(), 4);
  const shops = [
    "ZhouCun Gorgeous Furniture",
    "Zibo Lantu Sponge Factory",
    "Fuyuan Sponge Factory",
  ];
  assert.deepEqual(
    (await tabs.locator(".nmt").allTextContents()).slice(1),
    shops,
  );
  await p.locator('[data-field="a"] .facet-toggle').click();
  assert.deepEqual(
    await p.locator('[data-field="a"] label span').allTextContents(),
    shops,
  );
  await p.keyboard.press("Escape");
  for (let i = 1; i <= 3; i++) {
    await tabs.nth(i).click();
    assert.equal(await count(), sizes[i]);
  }
  assert.deepEqual(await p.locator(".vtab").allTextContents(), [
    "발주 관리",
    "재고 관리",
    "상품 관리",
    "매출 분석",
    "반품·품질 관리",
  ]);
  // 상품 관리: 상품 파일이 있으면 표, 없으면 올리기 안내
  await nav("상품 관리").click();
  await p.locator(".prodtable, .prodempty").first().waitFor();
  assert.equal(await p.locator(".coming-soon").count(), 0);
  // 매출 분석: 자료가 있으면 표, 없으면 매출 수집 안내
  await nav("매출 분석").click();
  await p.locator(".salestable, .prodempty").first().waitFor();
  // 재고 관리: 자료가 있으면 표, 없으면 재고 수집 안내
  await nav("재고 관리").click();
  await p.locator(".stocktable, .prodempty").first().waitFor();
  // 판매점 번호: ZhouCun 1-1, Zibo 1-2, Fuyuan 1-3
  assert.equal(
    await p.locator(".pagehead h2").innerText(),
    "1-3 · " + shops[2],
  );
  assert.deepEqual(await tabs.locator(".alias").allTextContents(), [
    "1-1",
    "1-2",
    "1-3",
  ]);
  // 수집 관리 아래 발주 수집 · 상품 수집 · 매출 수집
  assert.deepEqual(await p.locator(".side .collects .nav").allTextContents(), [
    "발주 수집",
    "상품 수집",
    "매출 수집",
    "재고 수집",
    "일괄 수집",
  ]);
  await p.locator(".side .collects .nav", { hasText: "상품 수집" }).click();
  assert.match(
    await p.locator(".pagehead h2").innerText(),
    /^계정1\(.+\) · 상품 수집$/,
  );
  assert.equal(await p.locator(".histtable tbody tr").count(), 3);
  // 판매점별 선택: 체크를 풀면 버튼 문구가 바뀌고, 줄마다 단독 수집 버튼이 있다
  const allBtn = p.getByRole("button", { name: "3개 판매점 모두 수집" });
  assert.ok(await allBtn.isDisabled());
  await p.locator(".goodstable tbody input").nth(1).uncheck();
  await p.getByRole("button", { name: "선택한 2개 판매점 수집" }).waitFor();
  assert.equal(
    await p.getByRole("button", { name: "이 판매점만 수집" }).count(),
    3,
  );
  await p.locator(".side .collects .nav", { hasText: "매출 수집" }).click();
  // 매출 수집: 기간 선택과 판매점별 수집 버튼
  assert.ok(
    await p.getByRole("button", { name: "3개 판매점 모두 수집" }).isDisabled(),
  );
  await p.getByRole("button", { name: "직접 선택" }).click();
  assert.equal(await p.locator('.salesbar input[type="date"]').count(), 2);
  // 수집 통계: 판매점별 현황과 모든 수집 내역. 종류로 거를 수 있다
  await p.locator(".side .statsnav").click();
  assert.equal(await p.locator(".pagehead h2").innerText(), "수집 통계");
  await p.locator(".statslog tbody tr").first().waitFor();
  assert.equal(await p.locator(".statstable .statsrow").count(), 12);
  assert.ok(
    (await p.locator(".statstable").innerText()).includes(
      "발송서 " + sizes[1] + "건",
    ),
  );
  // 판매점별 수치: 지표마다 도표 하나, 표에는 판매점마다 한 줄과 합계
  assert.equal(await p.locator(".statscharts .panel").count(), 6);
  assert.equal(await p.locator(".statscharts .hrow").count(), 18);
  assert.equal(await p.locator(".numberstable tbody tr").count(), 3);
  // 도표마다 원형·막대·선형으로 바꾸고, 다시 열어도 고른 형태가 남는다
  const chart = p.locator('[data-chart="sku"]');
  await chart.getByRole("button", { name: "원형" }).click();
  assert.equal(await chart.locator(".storepie path").count(), 3);
  await chart.getByRole("button", { name: "선형" }).click();
  assert.equal(await chart.locator("polyline").count(), 3);
  assert.equal(await p.locator(".statscharts .hrow").count(), 15);
  await p.locator(".side .tab").first().click();
  await p.locator(".side .statsnav").click();
  assert.equal(await chart.locator("polyline").count(), 3);
  await chart.getByRole("button", { name: "막대" }).click();
  await p.locator(".statslog tbody tr").first().waitFor();
  assert.equal(
    await p
      .locator(".numberstable tbody tr td:nth-child(5)")
      .first()
      .innerText(),
    String(sizes[1]),
  );
  // 상품 줄에도 등록일 범위가 날짜로 나온다
  const goods = p.locator(".statsrow", { hasText: "등록일" }).first();
  for (const n of [1, 2])
    assert.match(
      await goods
        .locator("td.mono")
        .nth(n - 1)
        .innerText(),
      /^\d{4}-\d\d-\d\d$/,
    );
  await p.locator(".statsbar").getByRole("button", { name: "재고" }).click();
  assert.deepEqual(
    [
      ...new Set(
        await p.locator(".statslog tbody tr td:nth-child(3)").allTextContents(),
      ),
    ],
    ["재고"],
  );
  // 예전 서버(내역 기능 없음)여도 재고의 수집일은 나오고, 이유를 알려 준다
  await p.route("**/api/stats", (r) => r.fulfill({ status: 404, body: "{}" }));
  await p.locator(".side .tab").first().click();
  await p.locator(".side .statsnav").click();
  await p.locator('.main [role="alert"], [role="alert"]').first().waitFor();
  assert.match(
    await p.locator(".statsrow", { hasText: "수집일" }).first().innerText(),
    /\d{4}-\d\d-\d\d/,
  );
  await p.unroute("**/api/stats");
  // 일괄 수집: 항목과 판매점을 체크한 만큼 버튼에 표시한다(확장 프로그램이 없으면 꺼짐)
  await p.locator(".side .collects .nav", { hasText: "일괄 수집" }).click();
  await p.getByRole("checkbox", { name: "매출 수집" }).uncheck();
  assert.ok(
    await p
      .getByRole("button", { name: "선택한 6개 항목 일괄 수집 · 판매점 3개" })
      .isDisabled(),
  );
  await nav("수집 관리").click();
  assert.equal(await p.locator(".aname").count(), 3);
  // 수집 내역: 수집본마다 한 줄, 최근 수집이 맨 위
  const at = await p
    .locator(".histtable tbody tr td:first-child")
    .allTextContents();
  assert.ok(at.length >= 3);
  assert.deepEqual(at, [...at].sort().reverse());
  await tabs.nth(3).click();
  assert.equal(await count(), sizes[3]);
  await tabs.first().click();
  await nav("발주 관리").click();
  assert.equal(await count(), total);
  const displayed = () =>
    p
      .locator("tbody tr")
      .evaluateAll((rows) =>
        rows.map((r) => [1, 2, 11].map((i) => r.cells[i].innerText)),
      );
  const original = await displayed();
  const facet = (k) => p.locator('.facet[data-field="' + k + '"]');
  async function choose(k, label) {
    const group = facet(k);
    if (!(await group.locator(".facet-options").count()))
      await group.locator(".facet-toggle").click();
    await group
      .locator("label")
      .filter({ hasText: label })
      .locator("input")
      .check();
  }
  const [status, shop, kind] = original[0];
  const other = original.find((r) => r[1] !== shop)[1];
  await choose("a", shop);
  await choose("a", other);
  const sizeOf = (name) => sizes[1 + shops.indexOf(name)];
  assert.equal(await count(), sizeOf(shop) + sizeOf(other));
  assert.equal(await p.locator(".tab[aria-pressed=true]").count(), 2);
  await choose("s", status);
  await choose("t", kind);
  assert.deepEqual(
    await displayed(),
    original.filter(
      ([s, a, t]) => s === status && [shop, other].includes(a) && t === kind,
    ),
  );
  await p.keyboard.press("Escape");
  await p.locator("#reset").click();
  assert.equal(await count(), total);
  assert.equal(await p.locator(".facet-toggle[data-selected=true]").count(), 0);
  await p.setViewportSize({ width: 390, height: 844 });
  await choose("a", shop);
  assert.equal(await count(), sizeOf(shop));
  await facet("a").locator(".facet-options button").click();
  assert.equal(await count(), total);
  await p.keyboard.press("Escape");
  await p.setViewportSize({ width: 1280, height: 800 });
  console.log("Combined filters OK");
  await p.locator(".st").first().click();
  assert.ok((await count()) < total);
  await p.locator("#reset").click();
  await p.locator(".trk").first().click();
  assert.ok((await count()) < total);
  await p.locator("#reset").click();
  await p.locator("input[type=file]").setInputFiles({
    name: "mock.xlsx",
    mimeType:
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    buffer: sampleWorkbook(),
  });
  await p.waitForFunction(
    (n) => document.querySelectorAll("tbody tr").length === n,
    total + 100,
  );
  await nav("수집 관리").click();
  await p.getByText("中文", { exact: true }).click();
  await p.getByRole("button", { name: "仅下载", exact: true }).waitFor();
  await p.getByText("한국어", { exact: true }).click();
  console.log("dashboard OK");
  const calls = [];
  await p.route("**/api/*", (r) => {
    calls.push([
      new URL(r.request().url()).pathname,
      r.request().headers()["x-temu-open"],
    ]);
    return r.fulfill({ json: null });
  });
  const pages = p.context().pages().length;
  // 확장 프로그램이 없으면 매칭 수집 버튼 2개는 꺼져 있다
  for (const name of [
    "다운로드 + SKC 매칭",
    "다운로드 + SKC·SKU 매칭",
    "SKC 매칭만",
    "SKC·SKU 매칭만",
    "SKU 매칭만",
  ])
    assert.ok(await p.getByRole("button", { name, exact: true }).isDisabled());
  await p.getByRole("button", { name: "다운로드만", exact: true }).click();
  await p.locator('[role="alert"]').waitFor({ timeout: 5000 });
  // 앱 안에서 탭을 열지 않고, 서버에 Mac Chrome을 열어 달라고 요청한다
  assert.deepEqual(calls, [["/api/chrome", "1"]]);
  assert.equal(p.context().pages().length, pages);
  console.log("Current browser fallback OK");
} finally {
  await b.close();
}
