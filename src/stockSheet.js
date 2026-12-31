// 재고 화면(sku-sale-out)에서 읽은 표 -> SKU별 행. 원문 칸은 그대로 두고 아는 열만 골라낸다.
const COLS = {
  today: [/今日|今天/],
  sales7: [/7\s*[天日]/],
  sales30: [/30\s*[天日]/],
  stock: [/可用库存/, /库存(?!.*天数)/],
  days: [/可售天数|库存.*天数/],
  pending: [/待发货备货单/],
};
const first = (re, t) => (re.exec(t) || [])[1] || "";
export const toNum = (v) => {
  const m = /-?\d[\d,]*(\.\d+)?/.exec(String(v ?? ""));
  return m ? Number(m[0].replace(/,/g, "")) : null;
};
export function parseStock({ head = [], rows = [] }) {
  const cols = {};
  for (const [key, list] of Object.entries(COLS))
    for (const re of list) {
      const i = head.findIndex((h) => re.test(h));
      if (i >= 0) {
        cols[key] = i;
        break;
      }
    }
  const idCol = (name) =>
    head.findIndex((h) => new RegExp("^" + name + "\\s*(ID)?$", "i").test(h));
  const items = rows.map((cells) => {
    const text = cells.join("\n");
    const id = (name) =>
      first(
        new RegExp(name + "\\s*(?:ID)?\\s*[:：]?\\s*(\\d{6,})", "i"),
        text,
      ) || first(/^(\d{6,})$/, cells[idCol(name)] || "");
    const item = { sku: id("SKU"), skc: id("SKC"), spu: id("SPU"), cells };
    for (const k in COLS) item[k] = k in cols ? toNum(cells[cols[k]]) : null;
    return item;
  });
  return { head, cols, items };
}
// 재고 상황: 판매 가능 일수로 나눈다. 긴급 3일 이하(또는 재고 0) · 양호 7일 초과 · 기타 그 사이나 일수 없음
export const STATES = ["urgent", "other", "good"];
export const stockState = (r) =>
  r.stock === 0 || (r.days != null && r.days <= 3)
    ? "urgent"
    : r.days > 7
      ? "good"
      : "other";
// 알림벨에 띄울 재고 부족 SKU: 재고 상황이 긴급인 것만, 판매 가능 일수가 짧은 순서로
export function shortages(stock, products) {
  return Object.entries(stock)
    .flatMap(([store, info]) => {
      const goods = products[store]?.items || [];
      return parseStock({
        head: info.head,
        rows: (info.items || []).map((r) => r.cells),
      })
        .items.filter((r) => stockState(r) === "urgent")
        .map((r) => {
          const exact = goods.find((x) => r.sku && x.sku === r.sku);
          const p = exact || goods.find((x) => r.skc && x.skc === r.skc);
          return {
            // 재고를 다시 수집하면 파일이 바뀌어, 아직 부족한 SKU는 새 알림이 된다
            id: [store, r.sku || r.skc, info.file].join("|"),
            store,
            sku: r.sku,
            title: p?.title || "",
            spec: exact ? [exact.s1, exact.s2].filter(Boolean).join(" ") : "",
            stock: r.stock,
            days: r.days,
          };
        });
    })
    .sort(
      (a, b) => (a.stock === 0 ? 0 : a.days) - (b.stock === 0 ? 0 : b.days),
    );
}
