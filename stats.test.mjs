import test from "node:test";
import assert from "node:assert/strict";
import {
  addNumbers,
  createdRange,
  dayRuns,
  productRange,
  salesRange,
  savedFile,
  storeNumbers,
  storeTrend,
  trendSlots,
} from "./src/stats.js";
test("reads store, time and period from saved file names", () => {
  assert.deepEqual(
    savedFile("A Shop__2026-12-24-141600224__2026-12-23~2026-12-23.xlsx"),
    {
      name: "A Shop",
      at: "2026-12-24 14:16:00",
      period: "2026-12-23~2026-12-23",
    },
  );
  assert.equal(savedFile("A__2026-12-24-141600224.json").period, "");
  assert.equal(savedFile(".diag-A.json"), null);
});
test("finds the created range of shipments", () => {
  assert.deepEqual(
    createdRange([
      ["FH2", "2026-12-10 10:00:00"],
      ["FH1", "2026-12-02 09:00:00"],
      ["FH3", ""],
    ]),
    { from: "2026-12-02", to: "2026-12-10" },
  );
  assert.deepEqual(createdRange([]), { from: "", to: "" });
});
test("uses the product creation time and groups missing days", () => {
  assert.deepEqual(
    productRange([{ c: "2026-03-05 11:00:00" }, { c: "2025-12-01 08:00:00" }]),
    { from: "2025-12-01", to: "2026-03-05" },
  );
  assert.deepEqual(dayRuns(["2026-11-30", "2026-12-01", "2026-12-04"]), [
    ["2026-11-30", "2026-12-01"],
    ["2026-12-04", "2026-12-04"],
  ]);
});
test("lists the sales days still missing up to yesterday", () => {
  const day = (d) => ({
    period: d + "~" + d,
    rows: 1,
    file: "A__2026-12-20-100000000__" + d + "~" + d + ".xlsx",
  });
  const files = [day("2026-12-10"), day("2026-12-12")];
  assert.deepEqual(salesRange(files, "2026-12-14", ["2026-12-13"]), {
    from: "2026-12-10",
    to: "2026-12-12",
    days: 2,
    missing: ["2026-12-11", "2026-12-14"],
  });
  assert.deepEqual(salesRange([], "2026-12-14").missing, []);
});

test("counts goods, daily sales and stock per store", () => {
  const file = (period, qty) => ({
    period,
    rows: 1,
    currency: "CNY",
    items: [{ spu: "1", qty, amount: qty * 10, uv: 5 }],
  });
  const a = storeNumbers({
    raw: [["FH1"], ["FH2"]],
    products: [
      { spu: "1", skc: "2", sku: "3" },
      { spu: "1", skc: "2", sku: "4" },
    ],
    // 기간 합계 파일은 빼고, 같은 날은 마지막 것만 센다
    sales: [
      file("2026-12-01~2026-12-07", 99),
      file("2026-12-01~2026-12-01", 1),
      file("2026-12-01~2026-12-01", 2),
      file("2026-12-02~2026-12-02", 3),
    ],
    stock: [{ stock: 4 }, { stock: null }],
  });
  assert.deepEqual(a, {
    spu: 1,
    skc: 1,
    sku: 2,
    shipments: 2,
    days: 2,
    qty: 5,
    amount: 50,
    uv: 10,
    cur: "CNY",
    stockSku: 2,
    stock: 4,
  });
  const none = storeNumbers({});
  assert.equal(none.sku, null);
  assert.equal(none.stock, null);
  const total = addNumbers([a, none]);
  assert.equal(total.sku, 2);
  assert.equal(total.mixed, false);
  assert.equal(addNumbers([a, { ...a, cur: "USD" }]).mixed, true);
});

test("builds the trend lines of a store", () => {
  const t = storeTrend({
    name: "A",
    raw: [
      ["FH1", "2026-12-01 10:00:00"],
      ["FH2", "2026-12-03 10:00:00"],
      ["FH3", "2026-12-03 11:00:00"],
    ],
    products: {
      file: "A__2027-01-05-100000000.xlsx",
      items: [{ c: "2026-11-02 08:00:00" }, { c: "2026-12-02 08:00:00" }],
    },
    sales: [
      { period: "2026-12-01~2026-12-01", rows: 1, items: [{ qty: 3 }] },
      { period: "2026-12-04~2026-12-04", rows: 1, items: [{ qty: 5 }] },
    ],
    stock: { file: "A__2026-12-05-100000000.json", items: [{ stock: 7 }] },
    events: [
      { kind: "stock", name: "A", at: "2026-12-02 12:00:00", stock: 4 },
      { kind: "stock", name: "A", at: "2026-12-02 09:00:00", stock: 9 },
      { kind: "stock", name: "B", at: "2026-12-03 09:00:00", stock: 1 },
    ],
  });
  assert.deepEqual(
    [...t.sku],
    [
      ["2026-11", 1],
      ["2026-12", 2],
      ["2027-01", 2],
    ],
  );
  assert.deepEqual([...t.shipments.values()], [1, 0, 2]);
  assert.deepEqual(
    [...t.stock],
    [
      ["2026-12-02", 4],
      ["2026-12-05", 7],
    ],
  );
  // 받지 않은 날은 0이 아니라 빈자리로 남는다
  assert.equal(t.qtyDay.has("2026-12-02"), false);
  assert.equal(trendSlots([t.qtyDay]).length, 4);
  assert.deepEqual(trendSlots([new Map()]), []);
  assert.deepEqual([...storeTrend({ name: "A" }).sku], []);
});
