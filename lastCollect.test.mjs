import test from "node:test";
import assert from "node:assert/strict";
import { lastRows, savedTimes } from "./src/lastCollect.js";

const saved = savedTimes(["A", "B"], {
  accounts: [{ id: "store:A", history: [{ at: "2026-12-29 13:27:15" }] }],
  products: {},
  sales: {
    A: [
      { file: "A__2026-12-18-152420667__2026-12-11~2026-12-17.xlsx" },
      { file: "A__2026-12-29-112918153__2026-12-22~2026-12-22.xlsx" },
    ],
  },
  stock: {
    A: { file: "A__2026-12-24-113709191.json" },
    B: { file: "B__2026-12-31-132242862.json" },
    C: { file: "C__2027-01-01-000000000.json" }, // 다른 계정
  },
  issues: { A: { qc: { file: "A__2027-01-01-093000000.json" } } },
});
const brief = (rows) => rows.map((r) => [r.kind, r.state, r.at]);

test("기억한 결과가 없으면 저장된 자료의 최근 시각을 보여 준다", () => {
  assert.deepEqual(brief(lastRows([], {}, saved)), [
    ["orders", "ok", "2026-12-29 13:27"],
    ["goods", "none", ""],
    ["sales", "ok", "2026-12-29 11:29"],
    ["stock", "ok", "2026-12-31 13:22"],
    ["returns", "none", ""],
    ["exceptions", "none", ""],
    ["qc", "ok", "2027-01-01 09:30"],
    ["quality", "none", ""],
  ]);
});
test("가장 나중 결과를 고르고, 진행 중인 항목은 진행 상태를 보여 준다", () => {
  const old = { state: "ok", at: "2026-12-30 09:00", text: "예전" };
  const rows = lastRows(
    [
      { kind: "orders", state: "run", text: "" },
      { kind: "sales", state: "bad", at: "2026-12-31 10:00", text: "실패" },
    ],
    { orders: old, sales: old, stock: old },
    saved,
  );
  assert.deepEqual(brief(rows.slice(0, 4)), [
    ["orders", "run", ""],
    ["goods", "none", ""],
    ["sales", "bad", "2026-12-31 10:00"],
    ["stock", "ok", "2026-12-31 13:22"],
  ]);
  assert.equal(rows[0].savedAt, "2026-12-29 13:27");
});
