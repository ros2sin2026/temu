import test from "node:test";
import assert from "node:assert/strict";
import { checkIssue, mergeIssue, shownCols } from "./src/issueSheet.js";

const head = ["", "序号", "退货包裹号", "状态", "打包完成时间", "操作"];
const row = (no, state, day) => ["", "1", no, state, day + " 10:00:00", "x"];
const file = (name, start, end, rows, h = head) => ({
  file: name,
  period: { start, end },
  sets: [{ tab: "", head: h, rows, total: rows.length }],
});
test("반품: 새로 받은 기간은 바꾸고, 그 밖의 날짜는 남긴다", () => {
  const out = mergeIssue("returns", [
    file("a", "2026-12-20", "2026-12-22", [
      row("T1", "old", "2026-12-20"),
      row("T2", "old", "2026-12-21"),
      row("T3", "gone", "2026-12-22"),
    ]),
    file("b", "2026-12-21", "2026-12-23", [
      row("T2", "new", "2026-12-21"),
      row("T4", "new", "2026-12-23"),
    ]),
    file("c", "2026-12-24", "2026-12-24", [], []), // 0건인 날
  ]);
  assert.deepEqual(
    out.sets[0].rows.map((r) => [r[2], r[3]]),
    [
      ["T4", "new"],
      ["T2", "new"],
      ["T1", "old"],
    ],
  );
  assert.equal(out.file, "c");
  assert.equal(out.periods.length, 3);
  assert.deepEqual(shownCols(head), [2, 3, 4]);
});
test("검사결과: 불합격만 새로 받아도 전에 받은 합격 자료를 남긴다", () => {
  const set = (tab, n) => ({ tab, head: ["x"], rows: [[n]], total: 1 });
  const out = mergeIssue("qc", [
    { file: "a", sets: [set("抽检不合格", "1"), set("抽检完成", "2")] },
    { file: "b", sets: [set("抽检不合格", "3")] },
  ]);
  assert.deepEqual(
    out.sets.map((s) => [s.tab, s.rows[0][0], s.file]),
    [
      ["抽检不合格", "3", "b"],
      ["抽检完成", "2", "a"],
    ],
  );
  assert.deepEqual(checkIssue("qc", [set("抽检不合格", "1")]), []);
  assert.throws(() => checkIssue("qc", []));
  assert.throws(() => checkIssue("qc", [set("다른 탭", "1")]));
});
test("품질: 구간마다 가장 최근 자료를 쓴다", () => {
  const set = (tab, n) => ({ tab, head: ["x"], rows: [[n]], total: 1 });
  const out = mergeIssue("quality", [
    { file: "a", sets: [set("品质分＜60", "1"), set("70≤品质分＜90", "2")] },
    { file: "b", sets: [set("品质分＜60", "3")] },
  ]);
  assert.deepEqual(
    out.sets.map((x) => [x.tab, x.rows[0][0]]),
    [
      ["品质分＜60", "3"],
      ["70≤品质分＜90", "2"],
    ],
  );
});
test("탭이 바뀌지 않은 채 읽은 자료는 거절하고, 덜 읽은 탭을 알려 준다", () => {
  const set = (tab, rows, total = rows.length) => ({
    tab,
    head: ["商品信息", "品质分"],
    rows: rows.map((n) => ["SPU " + n, String(n)]),
    total,
  });
  const good = [
    set("品质分＜60", [58.4]),
    set("60≤品质分＜70", [60, 69.9]),
    set("70≤品质分＜90", [70, 89], 5),
    set("90≤品质分≤100", [100]),
  ];
  assert.deepEqual(checkIssue("quality", good), ["70≤品质分＜90 2/5"]);
  assert.throws(() =>
    checkIssue("quality", [{ ...good[1], tab: good[0].tab }]),
  );
  assert.deepEqual(checkIssue("quality", good.slice(0, 2)), []); // 고른 구간만
  assert.throws(() =>
    checkIssue("qc", [set("抽检不合格", [1]), set("抽检完成", [1])]),
  );
  assert.deepEqual(
    checkIssue("qc", [set("抽检不合格", []), set("抽检完成", [])]),
    [],
  );
  const near = [
    set("品质分＜60", [60]),
    set("60≤品质分＜70", [59.9]),
    set("70≤品质分＜90", [90]),
    set("90≤品质分≤100", [95]),
  ];
  assert.deepEqual(checkIssue("quality", near), []); // 반올림한 경계 값
  assert.throws(
    () =>
      checkIssue("quality", [set("品质分＜60", [58, 64.3]), ...near.slice(1)]),
    /品质分＜60 · 1\/2행 점수 64.3/,
  );
});
