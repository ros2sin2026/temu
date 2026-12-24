import test from "node:test";
import assert from "node:assert/strict";
import * as XLSX from "xlsx";
import { parseSales, currencyOf } from "./src/salesSheet.js";

const sheet = (rows) => {
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(
    book,
    XLSX.utils.aoa_to_sheet(rows),
    "活动商品明细",
  );
  return XLSX.write(book, { type: "buffer", bookType: "xlsx" });
};
const HEAD = [
  "序号",
  "商品信息",
  "SPU ID",
  "活动成交额",
  "活动销量",
  "总访客数",
  "点击访客数",
  "支付访客数",
  "访客点击转化率",
  "访客支付转化率",
];

test("거래액의 통화 기호(¥)를 읽고 숫자는 그대로 둔다", () => {
  const r = parseSales(
    sheet([
      HEAD,
      [
        "1",
        "상품",
        "49359494754",
        "¥1992.1",
        "21",
        "6472",
        "441",
        "21",
        "6.81%",
        "0.32%",
      ],
    ]),
  );
  assert.equal(r.currency, "CNY");
  assert.equal(r.items[0].amount, 1992.1);
  assert.equal(r.items[0].cvr, 0.0032);
});

test("통화 기호가 없으면 빈 값", () => {
  assert.equal(
    parseSales(
      sheet([HEAD, ["1", "상품", "1", "125", "1", "1", "1", "1", "1%", "1%"]]),
    ).currency,
    "",
  );
  assert.deepEqual(["¥1", "￥2", "$3", "€4", "12"].map(currencyOf), [
    "CNY",
    "CNY",
    "USD",
    "EUR",
    "",
  ]);
});

test("날짜별 매출: 하루짜리 파일만 쓰고, 합칠 때 비율은 다시 계산한다", async () => {
  const { dailyFiles, mergeDays, eachDay } = await import("./src/salesDays.js");
  const item = (amount, uv, clickUv, payUv) => ({
    spu: "1",
    amount,
    qty: 1,
    uv,
    clickUv,
    payUv,
    ctr: 9,
    cvr: 9,
  });
  const files = dailyFiles([
    { period: "2026-12-11~2026-12-17", rows: 1, items: [item(999, 1, 1, 1)] },
    { period: "2026-12-11~2026-12-11", rows: 1, items: [item(1, 1, 1, 1)] },
    { period: "2026-12-11~2026-12-11", rows: 1, items: [item(10, 100, 10, 1)] },
    { period: "2026-12-12~2026-12-12", rows: 1, items: [item(20, 300, 10, 3)] },
    { period: "2026-12-13~2026-12-13", rows: 0, items: [] },
  ]);
  assert.deepEqual([...files.keys()], ["2026-12-11", "2026-12-12"]);
  const [r] = mergeDays([...files.values()]);
  assert.equal(r.amount, 30);
  assert.equal(r.ctr, 0.05);
  assert.equal(r.cvr, 0.01);
  assert.deepEqual(eachDay("2026-11-30", "2026-12-01"), [
    "2026-11-30",
    "2026-12-01",
  ]);
});

test("날짜별 표: 빠진 날은 미수집, 합계는 고른 기간만, 당일에 받은 날은 다시 받는다", async () => {
  const { dailyFiles, dayTotals, doneDays } = await import(
    "./src/salesDays.js"
  );
  const f = (d, at, amount) => ({
    file: `A__${at}-101010101__${d}~${d}.xlsx`,
    period: d + "~" + d,
    rows: 1,
    items: [{ spu: "1", amount, qty: 1, uv: 100, clickUv: 10, payUv: 2 }],
  });
  const a = [
    f("2026-12-20", "2026-12-24", 10),
    f("2026-12-22", "2026-12-22", 30),
  ];
  const stores = [
    { days: dailyFiles(a) },
    { days: dailyFiles([f("2026-12-20", "2026-12-24", 5)]) },
  ];
  const all = dayTotals(stores);
  assert.deepEqual(
    all.days.map((x) => [x.d, x.got, x.amount]),
    [
      ["2026-12-20", 2, 15],
      ["2026-12-21", 0, 0],
      ["2026-12-22", 1, 30],
    ],
  );
  assert.deepEqual(
    [all.total.got, all.total.amount, all.total.cvr],
    [2, 45, 0.02],
  );
  const one = { from: "2026-12-22", to: "2026-12-22" };
  assert.equal(dayTotals(stores, one).total.amount, 30);
  assert.deepEqual(doneDays(a), ["2026-12-20"]);
});

test("재고 상황: 3일 이하·재고 0은 긴급, 7일 초과는 양호, 나머지는 기타", async () => {
  const { stockState } = await import("./src/stockSheet.js");
  assert.deepEqual(
    [
      [5, 0.92],
      [5, 3],
      [0, null],
      [0, 30],
      [5, 3.38],
      [5, 7],
      [5, 7.1],
      [5, null],
    ].map(([stock, days]) => stockState({ stock, days })),
    ["urgent", "urgent", "urgent", "urgent", "other", "other", "good", "other"],
  );
});

test("빠진 날짜: 받은 날과 0건으로 확인된 날은 빼고, 당일에 받은 날은 넣는다", async () => {
  const { missingDays } = await import("./src/salesDays.js");
  const f = (d, at) => ({
    file: `A__${at}-101010101__${d}~${d}.xlsx`,
    period: d + "~" + d,
    rows: 1,
    items: [],
  });
  assert.deepEqual(
    missingDays(
      [f("2026-12-20", "2026-12-24"), f("2026-12-22", "2026-12-22")],
      "2026-12-20",
      "2026-12-23",
      ["2026-12-21"],
    ),
    ["2026-12-22", "2026-12-23"],
  );
});

test("전날 값이 섞인 파일은 새 상품이 몇 개 늘어도 같은 자료로 본다", async () => {
  const { sameData } = await import("./src/salesDays.js");
  const x = (spu, uv, amount = 0) => ({
    spu,
    uv,
    amount,
    qty: 0,
    clickUv: 1,
    payUv: 0,
  });
  const day1 = [x("1", 100, 5), x("2", 80), x("3", 60), x("4", 3)];
  assert.equal(sameData([...day1, x("5", 40)], day1), true);
  assert.equal(
    sameData([x("1", 90, 5), x("2", 80), x("3", 61), x("4", 3)], day1),
    false,
  );
  assert.equal(sameData([x("4", 3)], day1), false);
});
