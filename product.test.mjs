import { test } from "node:test";
import assert from "node:assert/strict";
import XLSX from "xlsx";
import { parseProducts, isProductSheet } from "./src/productSheet.js";
const head = [
  "商品标题",
  "SPU ID",
  "SKC ID",
  "SKU ID",
  "SKC货号",
  "SKU货号",
  "叶子类目名称",
  "商品状态",
  "规格1名称",
  "规格2名称",
  "申报价格(CNY)",
  "申报价格状态",
  "创建时间",
];
const book = (rows) => {
  const b = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(b, XLSX.utils.aoa_to_sheet(rows), "Sheet1");
  return XLSX.write(b, { type: "buffer", bookType: "xlsx" });
};
test("product sheet keeps 12-digit ids and drops duplicate SKUs", () => {
  const row = [
    "枕",
    56853959881,
    454106855466,
    448906825714,
    "2025/0311",
    "",
    "孕妇枕",
    "在售中",
    "颜色：黑色",
    "",
    118,
    "已生效",
    "2026-12-14 18:55:36",
  ];
  const bytes = book([
    head,
    row,
    row,
    [...row.slice(0, 3), 504623975410, ...row.slice(4)],
  ]);
  assert.ok(isProductSheet(bytes));
  const { items } = parseProducts(bytes);
  assert.equal(items.length, 2);
  assert.equal(items[0].skc, "454106855466");
  assert.equal(items[0].sku, "448906825714");
  assert.equal(items[0].price, 118);
});
test("shipping export is not a product sheet", () => {
  const bytes = book([
    ["发货单号", "发货单创建时间"],
    ["FH1", "2026-12-01"],
  ]);
  assert.equal(isProductSheet(bytes), false);
  assert.throws(() => parseProducts(bytes), /商品标题/);
});

test("등록일 도표 칸: 월은 빠진 달을 채우고, 일은 고른 달 전체를 만든다", async () => {
  const { dateSlots } = await import("./src/dateSlots.js");
  const d = ["2025-11-30 10:00:00", "2026-02-03 09:00:00"];
  assert.deepEqual(dateSlots(d, "month", ""), [
    "2025-11",
    "2025-12",
    "2026-01",
    "2026-02",
  ]);
  assert.equal(dateSlots(d, "day", "2026-02").length, 28);
  assert.equal(dateSlots(d, "day", "").at(-1), "2026-02-03");
  assert.deepEqual(dateSlots([""], "month", ""), []);
});
