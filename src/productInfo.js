import { PRODUCT_STATUS } from "./productStatus";

const list = (values, n = 3) => {
  const all = [...new Set(values.filter(Boolean))];
  return (
    all.slice(0, n).join(", ") + (all.length > n ? " +" + (all.length - n) : "")
  );
};
// 도표 설명 상자에 넣을 상품 정보 줄. items: 같은 SPU(또는 SKU)의 상품 기본정보 행
export function productInfo(items, L, lang) {
  if (!items.length) return [];
  const prices = items.map((x) => x.price).filter((p) => p != null);
  const min = Math.min(...prices),
    max = Math.max(...prices);
  const status = list(
    items.map((x) => (lang === "ko" ? PRODUCT_STATUS[x.st]?.[1] : "") || x.st),
  );
  return [
    items[0].cat && L.prod.cat + " " + items[0].cat,
    status && L.thS + " " + status,
    prices.length &&
      L.prod.price + " " + (min === max ? min : min + " ~ " + max),
  ].filter(Boolean);
}
export { list as shortList };
