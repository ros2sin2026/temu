import test from "node:test";
import assert from "node:assert/strict";
import { shortages } from "./src/stockSheet.js";

const head = ["SKU ID", "可用库存", "可售天数"];
const items = (...rows) => rows.map((cells) => ({ cells }));

test("재고 0이나 판매 가능 3일 이하만, 급한 것부터 알린다", () => {
  const stock = {
    A: {
      file: "a1",
      head,
      items: items(
        ["1000001", "5", "3"],
        ["1000002", "9", "3.5"],
        ["1000003", "80", "20"],
      ),
    },
    B: { file: "b1", head, items: items(["1000004", "0", "-"]) },
  };
  const products = {
    A: { items: [{ sku: "1000001", title: "스펀지", s1: "흰색", s2: "L" }] },
  };
  const list = shortages(stock, products);
  assert.deepEqual(
    list.map((x) => [x.store, x.sku, x.stock, x.title, x.spec]),
    [
      ["B", "1000004", 0, "", ""],
      ["A", "1000001", 5, "스펀지", "흰색 L"],
    ],
  );
  stock.A.file = "a2"; // 다시 수집하면 새 알림
  assert.notEqual(shortages(stock, products)[1].id, list[1].id);
  assert.deepEqual(shortages({}, {}), []);
});
