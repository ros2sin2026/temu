// 발송서 목록 화면에서 읽은 행 원문 -> 상품 정보
// 원문(text, extra)은 그대로 저장하므로, 이 해석만 고치면 다시 수집하지 않아도 된다.
const LABEL = /[:：]/;
const NOISE =
  /^(FH|WB|SPU|SKC|SKU|货号|发货|收货|物流|状态|创建|操作|查看|打印|待|已|共|件|数量|仓库|备货|规格|单号|颜色|尺码|型号|尺寸)/;
const SPEC = /^(颜色|尺码|型号|规格|尺寸|款式|材质)\s*[:：]/;
const first = (re, t) => (re.exec(t) || [])[1] || "";
const all = (re, t) => [...t.matchAll(re)].map((m) => m[1]);

export function parseDetail(item) {
  const extra = (item.extra || []).map((cells) => [].concat(cells).join("\n"));
  // pkg: 包裹详情 팝업에서 읽은 SKU 정보
  const text = [item.text || "", ...extra, item.pkg || ""].join("\n");
  const lines = text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  const spu = first(/SPU\s*(?:ID)?\s*[:：]?\s*(\d{6,})/i, text);
  const skc = first(/SKC\s*(?:ID)?\s*[:：]?\s*(\d{6,})/i, text);
  // 包裹详情 표: "SKU ID  属性集  实际发货数(件)" 다음 줄들이 SKU별 행
  const skus = [];
  for (const m of (item.pkg || "").matchAll(
    /^[ \t]*(\d{6,})(?:\t([^\t\n]*)\t|[ ]+(.+?)[ ]+)(\d+)[ \t]*$/gm,
  ))
    if (!skus.some((x) => x.sku === m[1]))
      skus.push({ sku: m[1], spec: (m[2] ?? m[3]).trim(), qty: Number(m[4]) });
  const shipped = skus.filter((x) => x.qty > 0);
  const skuIds = [
    ...new Set([
      ...(shipped.length ? shipped : skus).map((x) => x.sku),
      ...all(/SKU\s*ID\s*[:：]\s*(\d{6,})/gi, text),
    ]),
  ];
  const pkgQty = Number(
    first(/实际发货总件数[^\n]*\n\s*(\d+)/, item.pkg || ""),
  );
  const skcNo = first(/(?:SKC\s*)?货号\s*[:：]?\s*([^\s:：]+)/, text);
  const qty =
    pkgQty ||
    Number(
      first(/(?:发货(?:数量|数|件数)|送货数量|数量)\s*[:：]?\s*(\d+)/, text) ||
        first(/共\s*(\d+)\s*件/, text),
    );
  const specs = [
    ...new Set([
      ...lines.filter((l) => SPEC.test(l)),
      ...(shipped.length ? shipped : skus).map((x) => x.spec).filter(Boolean),
    ]),
  ];
  const order =
    first(/备货单号\s*[:：]\s*(WB\d{6,})/, text) || first(/(WB\d{6,})/, text);
  // 화면의 店铺名称: 내려받은 계정과 같은지 검증하는 데 쓴다
  const shop =
    all(/店铺名称\s*[:：]\s*([^\n]+)/g, text)
      .map((x) => x.trim())
      .find((x) => x && x !== "-") || "";
  const named = first(
    /(?:^|\n)\s*(?:商品)?名称\s*[:：]\s*([^\n]+)/,
    text,
  ).trim();
  const cjk = (l) => (l.match(/[\u4e00-\u9fff]/g) || []).length;
  const name =
    named ||
    lines
      .filter(
        (l) => !LABEL.test(l.slice(0, 8)) && !NOISE.test(l) && cjk(l) >= 4,
      )
      .sort((a, b) => cjk(b) - cjk(a))[0] ||
    "";
  return {
    name,
    spu,
    skc,
    skuIds,
    skus,
    specs,
    skcNo,
    qty: qty || null,
    order,
    shop,
    img: item.imgs?.[0] || "",
  };
}
