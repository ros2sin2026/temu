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
