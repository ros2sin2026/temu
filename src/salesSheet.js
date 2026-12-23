import * as XLSX from "xlsx";

// 마케팅 데이터(data-full 批量导出数据) 엑셀: 형식을 아직 모르므로 그대로 보관하고,
// 첫 시트의 머리글·행 수와 안에 든 긴 숫자(SKC·SKU·SPU 후보)만 뽑아 판매점 확인에 쓴다.
export function readSales(bytes) {
  const book = XLSX.read(bytes, { type: "buffer", cellDates: false });
  const sheets = book.SheetNames.map((name) => {
    const rows = XLSX.utils.sheet_to_json(book.Sheets[name], {
      header: 1,
      raw: true,
      defval: "",
    });
    return { name, head: (rows[0] || []).map(String), rows: rows.length - 1 };
  });
  const ids = new Set();
  for (const name of book.SheetNames)
    for (const cell of Object.values(book.Sheets[name])) {
      const v = cell && typeof cell === "object" ? String(cell.v ?? "") : "";
      for (const m of v.matchAll(/\b\d{8,14}\b/g)) ids.add(m[0]);
    }
  return { sheets, ids };
}

// 마케팅 데이터 '活动商品明细' 시트: SPU 한 줄씩
const SALES_COLS = {
  name: "商品信息",
  spu: "SPU ID",
  amount: "活动成交额",
  qty: "活动销量",
  uv: "总访客数",
  clickUv: "点击访客数",
  payUv: "支付访客数",
  ctr: "访客点击转化率",
  cvr: "访客支付转化率",
};
const num = (v) => {
  if (typeof v === "number") return v;
  const s = String(v ?? "").replace(/[,¥￥\s]/g, "");
  if (!s || s === "-") return null;
  const n = Number(s.replace(/%$/, ""));
  return Number.isFinite(n) ? (s.endsWith("%") ? n / 100 : n) : null;
};
const CURRENCY = [
  [/[¥￥]|CNY|RMB|元/, "CNY"],
  [/US\$|USD|\$/, "USD"],
  [/€|EUR/, "EUR"],
  [/₩|KRW|원/, "KRW"],
];
export function currencyOf(v) {
  const s = String(v ?? "");
  return (CURRENCY.find(([re]) => re.test(s)) || [, ""])[1];
}
export function parseSales(bytes) {
  const book = XLSX.read(bytes, { type: "buffer" });
  const rows = XLSX.utils.sheet_to_json(book.Sheets[book.SheetNames[0]], {
    header: 1,
    raw: true,
    defval: "",
  });
  const head = (rows[0] || []).map((h) => String(h).trim());
  const idx = Object.fromEntries(
    Object.entries(SALES_COLS).map(([k, h]) => [k, head.indexOf(h)]),
  );
  const items = [];
  let currency = "";
  for (const r of rows.slice(1)) {
    const get = (k) => (idx[k] < 0 ? "" : r[idx[k]]);
    // 거래액 칸은 "¥1992.1"처럼 통화 기호가 붙은 글자로 온다
    if (!currency) currency = currencyOf(get("amount"));
    const spu = String(get("spu") ?? "").trim();
    if (!spu) continue;
    items.push({
      spu,
      name: String(get("name") ?? "").trim(),
      amount: num(get("amount")),
      qty: num(get("qty")),
      uv: num(get("uv")),
      clickUv: num(get("clickUv")),
      payUv: num(get("payUv")),
      ctr: num(get("ctr")),
      cvr: num(get("cvr")),
    });
  }
  return { sheet: book.SheetNames[0], head, items, currency };
}
