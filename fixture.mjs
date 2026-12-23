import XLSX from "xlsx";
export function sampleWorkbook() {
  const rows = [
    ["发货单号", "发货单创建时间", "发货单状态", "物流单号", "收货仓库"],
  ];
  for (let i = 0; i < 100; i++)
    rows.push([
      "FH" + (123456789 + i),
      "2026-12-01 12:00:00",
      i % 2 ? "已取消" : "已收货",
      "T" + i,
      "测试",
    ]);
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet(rows), "Sheet1");
  return XLSX.write(book, { type: "buffer", bookType: "xlsx" });
}
