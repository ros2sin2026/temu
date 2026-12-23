// 상품 기본정보(SKU 행 목록)와 발송서 상품 정보를 SKU ID → SKC ID → SPU ID 순서로 맞춘다.
// 货号는 여러 상품이 같은 값을 써서 기준으로 쓰지 않는다.
export function buildIndex(items) {
  const sku = {},
    skc = {},
    spu = {},
    spec = {};
  for (const it of items) {
    sku[it.sku] = it;
    (skc[it.skc] ||= []).push(it);
    (spu[it.spu] ||= []).push(it);
    for (const s of [it.s1, it.s2].filter(Boolean))
      (spec[it.skc + "|" + s] ||= []).push(it);
  }
  return { sku, skc, spu, spec };
}

export function matchDetail(d, index) {
  if (!d || !index) return null;
  const bySku = (d.skuIds || []).map((id) => index.sku[id]).filter(Boolean);
  if (bySku.length) return { level: "SKU", item: bySku[0], skus: bySku };
  const group = index.skc[d.skc] || index.spu[d.spu];
  if (!group) return null;
  const level = index.skc[d.skc] ? "SKC" : "SPU";
  // 화면에 SKU ID 없이 옵션(颜色：黑色 등)만 있으면 같은 SKC 안에서 옵션으로 SKU를 찾는다
  const skus = (d.specs || [])
    .map((s) => index.spec[group[0].skc + "|" + s])
    .filter((list) => list?.length === 1)
    .map((list) => list[0]);
  return skus.length
    ? { level: "SKU", item: skus[0], skus }
    : { level, item: group[0], skus: [] };
}
