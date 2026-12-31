// 반품·이상·검사결과·품질 표를 도표와 상황 분석표로 묶는다. 화면에 있는 값만 세고 추정하지 않는다.
import { DATED, ISSUE_TABS } from "./issueSheet.js";

export const QC_FAIL = ISSUE_TABS.qc[0];
// 품질 구간의 상황 색: 60점 미만 빨강 · 60점대 주황 · 70~89점 파랑 · 90점 이상 초록
export const BAND_TONES = ["urgent", "warn", "other", "good"];
export const toneOf = (tab) =>
  tab === QC_FAIL
    ? "urgent"
    : BAND_TONES[ISSUE_TABS.quality.indexOf(tab)] || "good";

// 두 줄짜리 머리글은 "售后情况/品质售后率"처럼 이어져 있어 마지막 이름으로 찾는다
const last = (h) => h.split("/").at(-1);
export const issueRows = (sets) =>
  sets.flatMap(({ store, tab, head, rows }) => {
    const at = new Map(head.map((h, i) => [last(h), i]));
    return rows.map((cells) => ({
      store,
      tab,
      cells,
      get: (name) => (cells[at.get(name)] ?? "").trim(),
    }));
  });
const day = (text) => /\d{4}-\d\d-\d\d/.exec(text)?.[0] || "";
export const num = (text) => {
  const n = parseFloat(String(text).replace(/,/g, ""));
  return Number.isFinite(n) ? n : null;
};
export function product(text) {
  const pick = (re) => re.exec(text)?.[1].trim() || "";
  const name = text.split("\n")[0].trim();
  const spu = pick(/SPU(?: ID)?：\s*(\d+)/);
  const skc = pick(/SKC(?: ID)?：\s*(\d+)/);
  return {
    id: spu || name,
    name,
    spu,
    skc,
    category: pick(/类目：\s*([^\n]+)/),
  };
}
// "문제 이름\n(횟수)"가 이어진 칸
export const tally = (text) =>
  [...text.matchAll(/([^\n]+)\n\((\d+)\)/g)].map((m) => [
    m[1].trim(),
    Number(m[2]),
  ]);
export const dateOf = (kind, r) =>
  day(r.get(kind === "qc" ? "最新抽检时间" : DATED[kind] || ""));

// 도표의 막대를 눌렀을 때 그 막대에 든 행을 가리는 기준
const KEYS = {
  store: (r) => [r.store],
  warehouse: (r) => [r.get("退货子仓")],
  carrier: (r) => [r.get("物流商")],
  type: (r) => [r.get("异常类型")],
  handling: (r) => [r.get("仓端处理方式")],
  leaf: (r) => [r.get("末级类目名称")],
  category: (r) => [product(r.get("商品信息")).category],
  product: (r) => [product(r.get("商品信息")).id],
  problem: (r) => tally(r.get("售后问题")).map(([name]) => name),
};
export const matches = (kind, r, pick) =>
  !pick ||
  (pick.by === "date"
    ? dateOf(kind, r).startsWith(pick.key || "?")
    : KEYS[pick.by](r).includes(pick.key));

const sum = (rows, f) => rows.reduce((n, r) => n + (f(r) || 0), 0);
const distinct = (rows, f) => new Set(rows.map(f).filter(Boolean)).size;
// 많은 순서로 묶는다. n: 막대의 길이(기본은 행 수)
export function group(rows, by, weigh = () => 1) {
  const map = new Map();
  for (const r of rows)
    for (const key of KEYS[by](r)) {
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(r);
    }
  return [...map]
    .map(([key, list]) => ({ key, rows: list, n: sum(list, weigh) }))
    .sort((a, b) => b.n - a.n || (a.key < b.key ? -1 : 1));
}
const newest = (kind, rows) =>
  rows
    .map((r) => dateOf(kind, r))
    .sort()
    .at(-1) || "";

// 날짜별(31일이 넘으면 달별) 수. covered: 받은 기간들. 받지 않은 날은 0이 아니라 none으로 둔다
export function timeline(kind, rows, weigh = () => 1, covered = []) {
  const days = rows.map((r) => dateOf(kind, r)).filter(Boolean);
  const ends = [...days, ...covered.flatMap((p) => [p.start, p.end])].sort();
  if (!ends.length) return { unit: "day", items: [] };
  const [from, to] = [ends[0], ends.at(-1)];
  const span = (Date.parse(to) - Date.parse(from)) / 864e5 + 1;
  const unit = span > 31 ? "month" : "day";
  const size = unit === "month" ? 7 : 10;
  const keys = [];
  for (let t = Date.parse(from); t <= Date.parse(to); t += 864e5) {
    const key = new Date(t).toISOString().slice(0, size);
    if (keys.at(-1) !== key) keys.push(key);
  }
  return {
    unit,
    items: keys.map((key) => {
      const n = sum(rows, (r) =>
        dateOf(kind, r).startsWith(key) ? weigh(r) : 0,
      );
      const got =
        !covered.length ||
        covered.some(
          (p) => p.start.slice(0, size) <= key && p.end.slice(0, size) >= key,
        );
      return { key, n, none: !got && !n };
    }),
  };
}

export function returnStats(rows, covered) {
  const qty = (r) => num(r.get("退货数量(件)"));
  const all = sum(rows, qty);
  const warehouses = group(rows, "warehouse", qty);
  return {
    packs: rows.length,
    qty: all,
    waiting: rows.filter((r) => r.get("状态") !== "已出库").length,
    warehouses,
    carriers: group(rows, "carrier", qty),
    time: timeline("returns", rows, qty, covered),
    table: warehouses.map((g) => ({
      key: g.key,
      packs: g.rows.length,
      qty: g.n,
      share: all ? g.n / all : 0,
      waiting: g.rows.filter((r) => r.get("状态") !== "已出库").length,
      carrier: group(g.rows, "carrier")[0]?.key || "",
      last: newest("returns", g.rows),
    })),
  };
}
export function exceptionStats(rows, covered) {
  const types = group(rows, "type");
  return {
    count: rows.length,
    orders: distinct(rows, (r) => r.get("备货单号")),
    types,
    leaves: group(rows, "leaf"),
    time: timeline("exceptions", rows, undefined, covered),
    table: types.map((g) => ({
      key: g.key,
      count: g.n,
      share: g.n / rows.length,
      orders: distinct(g.rows, (r) => r.get("备货单号")),
      leaf: group(g.rows, "leaf")[0]?.key || "",
      handling: group(g.rows, "handling")
        .map((h) => [h.key, h.n])
        .filter(([key]) => key),
      last: newest("exceptions", g.rows),
    })),
  };
}
// 불합격만 센다. 합격(검사 완료) 탭에 불합격이 섞여 있는지 알 수 없어 불합격률은 내지 않는다.
// asOf: 수집한 날(YYYY-MM-DD)
export function qcStats(rows, asOf) {
  const fails = rows.filter((r) => r.tab === QC_FAIL);
  const products = group(fails, "product");
  const since = asOf
    ? new Date(Date.parse(asOf) - 29 * 864e5).toISOString().slice(0, 10)
    : "";
  return {
    count: fails.length,
    orders: distinct(fails, (r) => r.get("备货单号")),
    repeat: products.filter((g) => g.n > 1).length,
    recent: since ? fails.filter((r) => dateOf("qc", r) >= since).length : null,
    undated: fails.filter((r) => !dateOf("qc", r)).length,
    products,
    categories: group(fails, "category"),
    time: timeline("qc", fails),
    table: products.map((g) => ({
      key: g.key,
      ...product(g.rows[0].get("商品信息")),
      count: g.n,
      share: g.n / fails.length,
      skus: distinct(g.rows, (r) => r.get("SKU 信息")),
      orders: distinct(g.rows, (r) => r.get("备货单号")),
      last: newest("qc", g.rows),
    })),
  };
}
// 받지 않은 구간은 0개가 아니라 count: null
export function qualityStats(rows, collected) {
  const problems = (list) => {
    const map = new Map();
    for (const r of list)
      for (const [name, n] of tally(r.get("售后问题")))
        map.set(name, (map.get(name) || 0) + n);
    return [...map]
      .map(([key, n]) => ({ key, n }))
      .sort((a, b) => b.n - a.n || (a.key < b.key ? -1 : 1));
  };
  const mean = (list, name, weight) => {
    let total = 0;
    let by = 0;
    for (const r of list) {
      const v = num(r.get(name));
      const w = weight ? num(r.get(weight)) : 1;
      if (v == null || !w) continue;
      total += v * w;
      by += w;
    }
    return by ? total / by : null;
  };
  const describe = (list) => ({
    count: list.length,
    score: mean(list, "品质分"),
    cases: sum(list, (r) => num(r.get("品质售后次数"))),
    rate: mean(list, "品质售后率"),
    reviews: sum(list, (r) => num(r.get("评价数"))),
    stars: mean(list, "评价均分", "评价数"),
    problem: problems(list)[0]?.key || "",
    issues: problems(list).reduce((n, g) => n + g.n, 0),
  });
  return {
    ...describe(rows),
    problems,
    bands: ISSUE_TABS.quality.map((tab, i) => {
      const list = rows.filter((r) => r.tab === tab);
      const got = collected.includes(tab);
      return {
        key: tab,
        tone: BAND_TONES[i],
        ...describe(list),
        count: got ? list.length : null,
        share: got && rows.length ? list.length / rows.length : null,
      };
    }),
  };
}

// 목록 정렬. 숫자로 견줄 열과 그 값. 나머지 열은 글자(날짜 포함) 순서다
const plain = [
  "品质分",
  "品质售后率",
  "品质售后次数",
  "尺码售后次数",
  "评价数",
  "评价均分",
  "退货数量(件)",
  "差异件数",
];
const firstNum = (text) => num(/[\d.]+/.exec(text)?.[0]);
const total = (text) => {
  const list = tally(text);
  return list.length ? list.reduce((n, [, v]) => n + v, 0) : null;
};
const NUMERIC = {
  ...Object.fromEntries(plain.map((name) => [name, num])),
  尺码售后率: firstNum,
  合身情况: firstNum,
  凭证: firstNum,
  售后问题: total,
  负向评价类型: total,
};
// 처음 누를 때의 방향: 숫자와 시간은 큰 것(최근)부터, 글자는 가나다순
export const firstDir = (name) =>
  NUMERIC[name] || /时间$/.test(name) ? -1 : 1;
// 값이 없는 행은 방향과 상관없이 맨 뒤에 둔다. textOf: 판매점처럼 표의 칸이 아닌 열
export function sortRows(rows, name, dir, textOf = (r) => r.get(name)) {
  const value = (r) => {
    const text = textOf(r);
    if (NUMERIC[name]) return NUMERIC[name](text);
    return /^-*$/.test(text) ? null : text;
  };
  return rows
    .map((r) => [value(r), r])
    .sort(([a], [b]) => {
      if (a == null || b == null) return (a == null) - (b == null);
      return (
        dir *
        (typeof a === "number"
          ? a - b
          : a.localeCompare(b, undefined, { numeric: true }))
      );
    })
    .map(([, r]) => r);
}
