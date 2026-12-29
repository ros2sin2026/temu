import { addUp, dailyFiles, eachDay, missingDays } from "./salesDays.js";

// 저장된 파일 이름 -> 판매점, 수집 일시(한국 시간), 매출 기간
export function savedFile(file) {
  const m =
    /^(.+)__(\d{4}-\d\d-\d\d)-(\d\d)(\d\d)(\d\d)\d{3}(?:__(.+))?\.(?:xlsx|json)$/.exec(
      file,
    );
  return m
    ? { name: m[1], at: `${m[2]} ${m[3]}:${m[4]}:${m[5]}`, period: m[6] || "" }
    : null;
}
// 날짜·시각 글자들의 가장 이른 날과 늦은 날
export function dateRange(values) {
  const days = values
    .map((v) => String(v || "").slice(0, 10))
    .filter((d) => /^\d{4}-\d\d-\d\d$/.test(d))
    .sort();
  return { from: days[0] || "", to: days.at(-1) || "" };
}
// 발송서는 생성일, 상품은 등록일(创建时间) 범위
export const createdRange = (raw = []) => dateRange(raw.map((r) => r[1]));
export const productRange = (items = []) => dateRange(items.map((x) => x.c));
// 이어지는 날짜를 [처음, 끝] 구간으로 묶는다
export function dayRuns(days) {
  const runs = [];
  for (const d of days) {
    const last = runs.at(-1);
    if (last && Date.parse(d) - Date.parse(last[1]) === 86400000) last[1] = d;
    else runs.push([d, d]);
  }
  return runs;
}
// 판매점 하나의 매출: 하루씩 받은 날짜가 어디부터 어디까지인지, 그 뒤 어제까지 빠진 날은 언제인지
export function salesRange(files, yesterday, empty = []) {
  const days = [...dailyFiles(files).keys()].sort();
  return {
    from: days[0] || "",
    to: days.at(-1) || "",
    days: days.length,
    missing: missingDays(files, days[0], yesterday, empty),
  };
}

// 가용 재고 합계. 수량을 하나도 못 읽었으면 null
export function stockSum(items) {
  const counts = (items || []).map((x) => x.stock).filter((n) => n != null);
  return counts.length ? counts.reduce((a, b) => a + b, 0) : null;
}
// 판매점 하나의 수치. 받은 자료가 없으면 0이 아니라 null이다
export function storeNumbers({ raw, products, sales, stock }) {
  const kinds = (k) =>
    products ? new Set(products.map((x) => x[k]).filter(Boolean)).size : null;
  // 매출은 하루씩 받은 날만 더한다(기간 합계 파일과 겹치지 않게)
  const days = [...dailyFiles(sales).values()];
  const sold = days.flatMap((f) => f.items);
  return {
    spu: kinds("spu"),
    skc: kinds("skc"),
    sku: kinds("sku"),
    shipments: raw?.length ? raw.length : null,
    days: days.length,
    qty: days.length ? addUp(sold, "qty") : null,
    amount: days.length ? addUp(sold, "amount") : null,
    uv: days.length ? addUp(sold, "uv") : null,
    cur: days.length ? days[0].currency || "CNY" : "",
    stockSku: stock ? stock.length : null,
    stock: stockSum(stock),
  };
}
// 모든 판매점의 합계. 통화가 섞이면 mixed(거래액을 더할 수 없다)
export function addNumbers(stores) {
  const out = {};
  for (const k of [
    "spu",
    "skc",
    "sku",
    "shipments",
    "qty",
    "amount",
    "uv",
    "stockSku",
    "stock",
  ]) {
    const known = stores.map((s) => s[k]).filter((n) => n != null);
    out[k] = known.length ? known.reduce((a, b) => a + b, 0) : null;
  }
  const curs = [...new Set(stores.map((s) => s.cur).filter(Boolean))];
  return { ...out, cur: curs[0] || "", mixed: curs.length > 1 };
}

// 판매점 하나의 추이. 지표 -> Map(날짜 또는 달 -> 값)
export function storeTrend({ name, raw, products, sales, stock, events }) {
  const count = (values) => {
    const by = new Map();
    for (const v of values) if (v) by.set(v, (by.get(v) || 0) + 1);
    return by;
  };
  // 상품: 등록한 달까지의 누적 SKU 수. 마지막으로 수집한 달까지 잇는다
  const sku = new Map();
  const added = count(
    (products?.items || []).map((x) => String(x.c || "").slice(0, 7)),
  );
  const months = [...added.keys()].sort();
  const got = savedFile(products?.file || "")?.at.slice(0, 7);
  let sum = 0;
  for (const m of eachMonth(months[0], [months.at(-1), got].sort().at(-1)))
    sku.set(m, (sum += added.get(m) || 0));
  // 발주: 받은 발송서의 생성일별 건수. 받은 기간 안에서 없는 날은 0
  const made = count((raw || []).map((r) => String(r[1] || "").slice(0, 10)));
  const range = createdRange(raw);
  const shipments = new Map(
    (range.from ? eachDay(range.from, range.to) : []).map((d) => [
      d,
      made.get(d) || 0,
    ]),
  );
  const daily = [...dailyFiles(sales)];
  const sold = (k) => new Map(daily.map(([d, f]) => [d, addUp(f.items, k)]));
  // 재고: 수집한 날의 수량(같은 날은 마지막 것). events는 최근 것부터 온다
  const seen = new Map();
  for (const e of events || [])
    if (e.kind === "stock" && e.name === name && e.stock != null) {
      const d = e.at.slice(0, 10);
      if (!seen.has(d)) seen.set(d, e.stock);
    }
  const last = savedFile(stock?.file || "")?.at.slice(0, 10);
  const now = stockSum(stock?.items);
  if (last && now != null && !seen.has(last)) seen.set(last, now);
  return {
    sku,
    shipments,
    stock: seen,
    qtyDay: sold("qty"),
    amountDay: sold("amount"),
    uvDay: sold("uv"),
  };
}
export function eachMonth(from, to) {
  const out = [];
  if (!from || !to) return out;
  let [y, m] = from.split("-").map(Number);
  for (;;) {
    const key = y + "-" + String(m).padStart(2, "0");
    if (key > to) return out;
    out.push(key);
    if (++m > 12) [y, m] = [y + 1, 1];
  }
}
// 여러 판매점의 추이를 놓을 가로축: 빈 날도 자리를 둔다(하루 단위는 최근 62일)
export function trendSlots(maps) {
  const keys = maps.flatMap((m) => [...m.keys()]).sort();
  if (!keys.length) return [];
  return keys[0].length === 7
    ? eachMonth(keys[0], keys.at(-1))
    : eachDay(keys[0], keys.at(-1)).slice(-62);
}
