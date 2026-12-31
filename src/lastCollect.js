// 일괄 수집 화면의 '최근 수집' 표: 항목마다 가장 최근 결과 한 줄
import { ISSUE_KINDS } from "./issueSheet.js";
export const COLLECT_KINDS = [
  "orders",
  "goods",
  "sales",
  "stock",
  ...ISSUE_KINDS,
];
export const fileAt = (file) => {
  const m = /__(\d{4}-\d\d-\d\d)-(\d\d)(\d\d)/.exec(file || "");
  return m ? `${m[1]} ${m[2]}:${m[3]}` : "";
};
const latest = (list) => list.filter(Boolean).sort().at(-1) || "";
// 저장된 자료의 수집 시각: { orders: [{ name, at }], ... }. 자료가 없는 판매점은 뺀다
export function savedTimes(
  names,
  { accounts, products, sales, stock, issues = {} },
) {
  const at = {
    orders: (name) =>
      latest(
        (accounts.find((a) => a.id === "store:" + name)?.history || []).map(
          (h) => (h.at || "").slice(0, 16),
        ),
      ),
    goods: (name) => fileAt(products[name]?.file),
    sales: (name) => latest((sales[name] || []).map((f) => fileAt(f.file))),
    stock: (name) => fileAt(stock[name]?.file),
    ...Object.fromEntries(
      ISSUE_KINDS.map((kind) => [
        kind,
        (name) => fileAt(issues[name]?.[kind]?.file),
      ]),
    ),
  };
  return Object.fromEntries(
    COLLECT_KINDS.map((kind) => [
      kind,
      names.map((name) => ({ name, at: at[kind](name) })).filter((x) => x.at),
    ]),
  );
}
// 줄마다 { kind, state, at, text, savedAt, stores }
// live: 지금(또는 방금) 돌린 일괄 수집, records: 이 브라우저가 기억하는 결과, saved: savedTimes
export function lastRows(live, records, saved) {
  return COLLECT_KINDS.map((kind) => {
    const now = live.find((x) => x.kind === kind);
    const savedAt = latest(saved[kind].map((x) => x.at));
    if (now && !now.at) return { ...now, at: "", savedAt, stores: [] };
    const old = [now, records[kind]]
      .filter(Boolean)
      .sort((a, b) => (a.at < b.at ? 1 : -1))[0];
    // 다른 곳에서 더 나중에 수집했으면 저장된 자료를 따른다
    if (old && old.at >= savedAt) return { ...old, kind, savedAt, stores: [] };
    return {
      kind,
      state: savedAt ? "ok" : "none",
      at: savedAt,
      text: "",
      savedAt,
      stores: saved[kind],
    };
  });
}
