import * as XLSX from "xlsx";

// Temu 판매자 센터 商品基础信息 엑셀(SKU 한 줄씩) -> 화면용 SKU 목록
const COLS = {
  title: "商品标题",
  spu: "SPU ID",
  skc: "SKC ID",
  sku: "SKU ID",
  skcNo: "SKC货号",
  skuNo: "SKU货号",
  cat: "叶子类目名称",
  st: "商品状态",
  s1: "规格1名称",
  s2: "规格2名称",
  price: "申报价格(CNY)",
  pst: "申报价格状态",
  c: "创建时间",
};
const REQUIRED = ["title", "spu", "skc", "sku", "st", "s1"];
export function isProductSheet(bytes) {
  const book = XLSX.read(bytes, { type: "array", sheetRows: 1 });
  const head = XLSX.utils.sheet_to_json(book.Sheets[book.SheetNames[0]], {
    header: 1,
  })[0];
  return !!head && head.includes(COLS.title) && head.includes(COLS.sku);
}

export function parseProducts(bytes) {
  const book = XLSX.read(bytes, { type: "array" });
  const rows = XLSX.utils.sheet_to_json(book.Sheets[book.SheetNames[0]], {
    header: 1,
    raw: true,
    defval: "",
  });
  const head = (rows[0] || []).map((h) => String(h).trim());
  const idx = Object.fromEntries(
    Object.entries(COLS).map(([k, h]) => [k, head.indexOf(h)]),
  );
  const missing = REQUIRED.filter((k) => idx[k] < 0).map((k) => COLS[k]);
  if (missing.length) throw Error("missing " + missing.join(", "));
  const seen = new Set();
  const items = [];
  for (const r of rows.slice(1)) {
    const item = {};
    for (const k in COLS)
      item[k] = idx[k] < 0 ? "" : String(r[idx[k]] ?? "").trim();
    if (!item.sku || seen.has(item.sku)) continue;
    seen.add(item.sku);
    item.price = item.price === "" ? null : Number(item.price);
    items.push(item);
  }
  if (!items.length) throw Error("no rows");
  return { items };
}
