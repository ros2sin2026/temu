import test from "node:test";
import assert from "node:assert/strict";
import {
  exceptionStats,
  issueRows,
  matches,
  product,
  qcStats,
  qualityStats,
  returnStats,
  sortRows,
} from "./src/issueStats.js";

const make = (tab, head, rows, store = "A") =>
  issueRows([{ store, tab, head, rows }]);
test("검사결과: 불합격만 상품별로 세고 합격은 섞지 않는다", () => {
  const head = ["商品信息", "SKU 信息", "备货单号", "最新抽检时间"];
  const p = (n) => `상품${n}\n类目：床垫\nSPU ID：${n}\nSKC ID：9`;
  const rows = [
    ...make("抽检不合格", head, [
      [p(1), "a", "WB1", "2026-12-30 10:00:00"],
      [p(1), "b", "WB2", "2026-11-01 10:00:00"],
      [p(2), "c", "WB2", "--"],
    ]),
    ...make("抽检完成", head, [[p(3), "d", "WB9", "2026-12-31 10:00:00"]]),
  ];
  const s = qcStats(rows, "2027-01-01");
  assert.deepEqual(
    [s.count, s.products.length, s.repeat, s.orders, s.recent, s.undated],
    [3, 2, 1, 2, 1, 1],
  );
  assert.deepEqual(
    s.table.map((r) => [r.spu, r.category, r.count, r.skus, r.last]),
    [
      ["1", "床垫", 2, 2, "2026-12-30"],
      ["2", "床垫", 1, 1, ""],
    ],
  );
  assert.deepEqual(
    s.time.items.map((x) => [x.key, x.n]),
    [
      ["2026-11", 1],
      ["2026-12", 1],
    ],
  );
  const hit = (pick) => rows.filter((r) => matches("qc", r, pick)).length;
  assert.equal(hit({ by: "product", key: "1" }), 2);
  assert.equal(hit({ by: "date", key: "2026-12" }), 2);
});
test("품질: 구간별로 묶고, 받지 않은 구간은 0이 아니다", () => {
  const head = [
    "商品信息",
    "品质分",
    "主要品质问题/售后问题",
    "售后情况/品质售后率",
    "售后情况/品质售后次数",
    "用户评价情况/评价数",
    "用户评价情况/评价均分",
  ];
  const rows = make("品质分＜60", head, [
    [
      "a",
      "58.4",
      "Damaged\n(2)\nOther\n(1)\n查看占比",
      "2.00%",
      "4",
      "10",
      "4",
    ],
    ["b", "51.6", "Other\n(3)", "4.00%", "6", "30", "5"],
    ["c", "50", "-", "-", "-", "0", "-"],
  ]);
  const s = qualityStats(rows, ["品质分＜60", "90≤品质分≤100"]);
  const [low, warn, , good] = s.bands;
  assert.deepEqual([low.count, warn.count, good.count], [3, null, 0]);
  assert.deepEqual(
    [low.cases, low.rate, low.stars, low.problem, low.share],
    [10, 3, 4.75, "Other", 1],
  );
  assert.deepEqual(s.problems(rows), [
    { key: "Other", n: 4 },
    { key: "Damaged", n: 2 },
  ]);
});
test("반품: 창고별 수량을 더하고, 받지 않은 날을 구분한다", () => {
  const head = ["退货子仓", "状态", "退货数量(件)", "物流商", "打包完成时间"];
  const rows = make("", head, [
    ["W1", "已出库", "5", "X", "2026-12-25 10:00:00"],
    ["W1", "待出库", "1,000", "X", "2026-12-28 10:00:00"],
    ["W2", "已出库", "7", "Y", "2026-12-28 10:00:00"],
  ]);
  const s = returnStats(rows, [
    { start: "2026-12-25", end: "2026-12-26" },
    { start: "2026-12-28", end: "2026-12-28" },
  ]);
  assert.deepEqual([s.packs, s.qty, s.waiting], [3, 1012, 1]);
  assert.deepEqual(
    s.table.map((r) => [r.key, r.packs, r.qty, r.last]),
    [
      ["W1", 2, 1005, "2026-12-28"],
      ["W2", 1, 7, "2026-12-28"],
    ],
  );
  assert.deepEqual(
    s.time.items.map((x) => [x.n, x.none]),
    [
      [5, false],
      [0, false],
      [0, true],
      [1007, false],
    ],
  );
});
test("이상: 자료가 0건이어도 나눈다", () => {
  assert.deepEqual(exceptionStats([], []).table, []);
});
test("목록 정렬: 숫자는 크기로, 빈 값은 늘 맨 뒤로", () => {
  const head = [
    "品质分",
    "售后情况/品质售后次数",
    "售后问题",
    "备货单号",
    "反馈时间",
  ];
  const rows = make("", head, [
    ["9.5", "1,200", "A\n(2)\nB\n(9)", "WB10", "2026-12-02 10:00:00"],
    ["58.4", "-", "-", "--", "2026-12-30 10:00:00"],
    ["100", "30", "A\n(3)", "WB9", ""],
  ]);
  const by = (name, dir) =>
    sortRows(rows, name, dir).map((r) => r.get("品质分"));
  assert.deepEqual(by("品质分", 1), ["9.5", "58.4", "100"]);
  assert.deepEqual(by("品质售后次数", -1), ["9.5", "100", "58.4"]);
  assert.deepEqual(by("品质售后次数", 1), ["100", "9.5", "58.4"]);
  assert.deepEqual(by("售后问题", -1), ["9.5", "100", "58.4"]);
  assert.deepEqual(by("备货单号", 1), ["100", "9.5", "58.4"]);
  assert.deepEqual(by("反馈时间", -1), ["58.4", "9.5", "100"]);
});
test("상품 정보 한 칸을 상품명·SPU·SKC·카테고리로 나눈다", () => {
  const qc = "이름\n类目：床垫\nSPU ID：11\nSKC ID：22";
  const quality = "이름\n类目：\n床垫\nSPU：\n11";
  const same = { id: "11", name: "이름", spu: "11", category: "床垫" };
  assert.deepEqual(product(qc), { ...same, skc: "22" });
  assert.deepEqual(product(quality), { ...same, skc: "" });
});
