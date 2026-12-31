// 반품·이상·검사결과·품질 화면에서 읽은 표. 원문 칸은 그대로 두고, 여러 번 받은 기간 자료를 합친다.
export const ISSUE_KINDS = ["returns", "exceptions", "qc", "quality"];
// 기간을 골라 받는 화면과 그 기간이 가리키는 열
export const DATED = { returns: "打包完成时间", exceptions: "反馈时间" };
// 골라서 받을 수 있는 탭(화면의 이름). 검사결과는 불합격·합격(검사 완료), 품질은 점수 구간이다
export const ISSUE_TABS = {
  qc: ["抽检不合格", "抽检完成"],
  quality: ["品质分＜60", "60≤品质分＜70", "70≤品质分＜90", "90≤品质分≤100"],
};
const BANDS = {
  "品质分＜60": [0, 60],
  "60≤品质分＜70": [60, 70],
  "70≤品质分＜90": [70, 90],
  "90≤品质分≤100": [90, 100],
};
const HIDDEN = ["", "序号", "操作"]; // 화면에 보일 필요가 없는 열
const dayOf = (text) => (/\d{4}-\d\d-\d\d/.exec(text || "") || [""])[0];

// 저장하기 전 확인: 탭이 안 바뀐 채 읽은 자료를 막는다. 덜 읽은 탭은 "읽은 수/전체"로 돌려준다
export function checkIssue(kind, sets) {
  const names = sets.map((s) => s.tab);
  const known = ISSUE_TABS[kind] || [""];
  if (
    !sets.length ||
    new Set(names).size !== names.length ||
    !names.every((t) => known.includes(t))
  )
    throw Error("issueTabs");
  // 어느 탭이 왜 맞지 않는지 함께 알린다
  const fail = (why) => {
    throw Error("issueTabs · " + why);
  };
  const bodies = new Map();
  for (const { tab, rows } of sets) {
    if (!rows.length) continue;
    const body = JSON.stringify(rows);
    if (bodies.has(body)) fail(bodies.get(body) + " = " + tab);
    bodies.set(body, tab);
  }
  if (kind === "quality")
    sets.forEach(({ tab, head, rows }) => {
      const col = head.findIndex((h) => /^品质分/.test(h));
      if (rows.length && col < 0) fail(tab + " · 품질 점수 열 없음");
      // 화면의 점수는 반올림한 값이라(59.96 → 60.0) 경계에서 0.1까지는 받아들인다
      const [from, to] = BANDS[tab];
      const wrong = rows
        .map((r) => parseFloat(r[col]))
        .filter((n) => n < from - 0.1 || n > to + 0.1);
      if (wrong.length)
        fail(
          `${tab} · ${wrong.length}/${rows.length}행 점수 ${wrong.slice(0, 5).join(", ")}`,
        );
    });
  return sets
    .filter((s) => s.rows.length < s.total)
    .map((s) =>
      [s.tab, s.rows.length + "/" + s.total].filter(Boolean).join(" "),
    );
}
// 한 판매점의 저장본들(오래된 순서) -> 지금 보여 줄 자료.
// 기간 자료는 새 파일의 기간에 든 예전 행을 버리고 새 행을 넣는다
export function mergeIssue(kind, files) {
  const last = files.at(-1);
  // 탭을 골라 받으므로 탭마다 가장 최근 것을 쓴다
  if (ISSUE_TABS[kind])
    return {
      file: last.file,
      sets: ISSUE_TABS[kind].flatMap((tab) => {
        const from = files.findLast((f) => f.sets.some((s) => s.tab === tab));
        return from
          ? [{ ...from.sets.find((s) => s.tab === tab), file: from.file }]
          : [];
      }),
    };
  // 자료가 0건인 날의 화면에도 머리글은 있지만, 없으면 앞 파일의 것을 쓴다
  const head = files.findLast((f) => f.sets[0].head.length)?.sets[0].head || [];
  const date = head.indexOf(DATED[kind]);
  const no = head.indexOf("退货包裹号");
  let rows = [];
  for (const { period, sets } of files) {
    const from = sets[0].head;
    const same = from.join("\n") === head.join("\n");
    const fresh = sets[0].rows.map((r) =>
      same ? r : head.map((h) => r[from.indexOf(h)] ?? ""),
    );
    const ids = new Set(no < 0 ? [] : fresh.map((r) => r[no]));
    rows = rows.filter((r) => {
      const day = dayOf(r[date]);
      const replaced = day && day >= period.start && day <= period.end;
      return !replaced && !(no >= 0 && ids.has(r[no]));
    });
    rows.push(...fresh);
  }
  if (date >= 0) rows.sort((a, b) => (a[date] < b[date] ? 1 : -1));
  return {
    file: last.file,
    periods: files.map((f) => f.period),
    sets: [{ tab: "", head, rows, total: rows.length }],
  };
}
// 보여 줄 열 번호
export const shownCols = (head) =>
  head.map((h, i) => (HIDDEN.includes(h) ? -1 : i)).filter((i) => i >= 0);
