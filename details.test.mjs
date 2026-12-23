import { test } from "node:test";
import assert from "node:assert/strict";
import { parseDetail } from "./src/details.js";
test("reads product, SKC, 货号 and quantity from a scraped row", () => {
  const d = parseDetail({
    text: "FH2612170766275\n海绵坐垫靠垫测试商品\nSKC ID：454106855466\nSKC货号：2025/0311\n发货数量：5\n待仓库收货",
    imgs: ["https://x/a.jpg"],
  });
  assert.equal(d.name, "海绵坐垫靠垫测试商品");
  assert.equal(d.skc, "454106855466");
  assert.equal(d.skcNo, "2025/0311");
  assert.equal(d.qty, 5);
});
test("reads the real seller-center layout", () => {
  const d = parseDetail({
    text: "FH2612170766275\n需12-18 17:00:00前发货\n备货单号：WB2612163790067\n名称：1/2/3件装沙发垫支撑 ，立即提升下陷座椅\nSKC：62219264587\n货号：2025/0311\n店铺名称：ZhouCun Gorgeous Furniture\n返VMI\n发货数量：12件\n收货仓库：南海龙地1号子仓",
  });
  assert.equal(d.name, "1/2/3件装沙发垫支撑 ，立即提升下陷座椅");
  assert.equal(d.skc, "62219264587");
  assert.equal(d.qty, 12);
  assert.equal(d.order, "WB2612163790067");
  assert.equal(d.shop, "ZhouCun Gorgeous Furniture");
});
test("missing fields stay empty", () => {
  const d = parseDetail({ text: "FH1234567890\n待仓库收货" });
  assert.deepEqual([d.name, d.skc, d.qty], ["", "", null]);
});
import { buildIndex, matchDetail } from "./src/match.js";
const items = [
  { spu: "1", skc: "10", sku: "100", s1: "颜色：黑色", s2: "", title: "A" },
  { spu: "1", skc: "10", sku: "101", s1: "颜色：灰色", s2: "", title: "A" },
  { spu: "2", skc: "20", sku: "200", s1: "颜色：黑色", s2: "", title: "B" },
];
test("matches by SKU ID first, then SKC, then SPU", () => {
  const idx = buildIndex(items);
  assert.equal(
    matchDetail({ skuIds: ["101"], skc: "20" }, idx).item.sku,
    "101",
  );
  assert.equal(matchDetail({ skc: "20" }, idx).level, "SKC");
  assert.equal(matchDetail({ spu: "1" }, idx).level, "SPU");
  assert.equal(matchDetail({ skc: "99" }, idx), null);
});
test("resolves the SKU from the option text inside one SKC", () => {
  const m = matchDetail(
    { skc: "10", specs: ["颜色：灰色"] },
    buildIndex(items),
  );
  assert.deepEqual([m.level, m.item.sku], ["SKU", "101"]);
});

test("包裹详情 SKU 표(실제 화면)에서 SKU·옵션·수량을 읽는다", () => {
  const pkg =
    "包裹详情\n备货单号：WB2612163790067\n名称：沙发垫\nSKC：62219264587\n店铺名称：-\n实际发货总件数（件）\n12\nSKU ID\t属性集\t实际发货数(件)\t包裹信息\n69448851677\t3pcs(55cm*55cm*5.1cm)\t12\t\n包裹1：PC2612170902641货量\n12";
  const d = parseDetail({
    text: "备货单号：WB2612163790067\nSKC：62219264587\n店铺名称：ZhouCun Gorgeous Furniture",
    pkg,
  });
  assert.deepEqual(d.skuIds, ["69448851677"]);
  assert.equal(d.qty, 12);
  assert.equal(d.shop, "ZhouCun Gorgeous Furniture");
  assert.deepEqual(d.specs, ["3pcs(55cm*55cm*5.1cm)"]);
});

test("매출(活动商品明细) 엑셀을 SPU별로 읽는다", async () => {
  const XLSX = await import("xlsx");
  const { parseSales } = await import("./src/salesSheet.js");
  const ws = XLSX.utils.aoa_to_sheet([
    [
      "序号",
      "商品信息",
      "SPU ID",
      "活动成交额",
      "活动销量",
      "总访客数",
      "点击访客数",
      "支付访客数",
      "访客点击转化率",
      "访客支付转化率",
    ],
    [
      1,
      "沙发垫",
      "56853959881",
      "¥1,234.50",
      12,
      300,
      60,
      10,
      "20.00%",
      "3.33%",
    ],
  ]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "活动商品明细");
  const { items } = parseSales(
    XLSX.write(wb, { type: "buffer", bookType: "xlsx" }),
  );
  assert.equal(items.length, 1);
  assert.equal(items[0].amount, 1234.5);
  assert.equal(items[0].qty, 12);
  assert.equal(items[0].ctr, 0.2);
});

test("재고 화면 표에서 번호·재고·판매량 열을 고른다", async () => {
  const { parseStock } = await import("./src/stockSheet.js");
  const { items } = parseStock({
    head: [
      "商品信息",
      "SKU信息",
      "销量/今日",
      "销量/近7天",
      "销量/近30天",
      "库存/仓内可用库存",
      "库存可售天数",
    ],
    rows: [
      [
        "沙发垫\nSKC：62219264587",
        "SKU ID：69448851677",
        "3",
        "1,024",
        "-",
        "88",
        "12.5",
      ],
    ],
  });
  const { cells, ...rest } = items[0];
  assert.deepEqual(rest, {
    sku: "69448851677",
    skc: "62219264587",
    spu: "",
    today: 3,
    sales7: 1024,
    sales30: null,
    stock: 88,
    days: 12.5,
    pending: null,
  });
});

test("발주 엑셀은 긴 번호를 글자 그대로 담는다", async () => {
  const XLSX = await import("xlsx");
  const { ordersBook } = await import("./src/exportOrders.js");
  const bytes = XLSX.write(
    ordersBook(
      [["FH2612170766275", "417807822309", 12]],
      ["번호", "SKC ID", "수량"],
    ),
    { type: "buffer", bookType: "xlsx" },
  );
  const sheet = XLSX.read(bytes).Sheets.orders;
  assert.equal(sheet.B2.t, "s");
  assert.equal(sheet.B2.v, "417807822309");
  assert.equal(sheet.C2.v, 12);
});
