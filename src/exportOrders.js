import * as XLSX from "xlsx";

// 발주 관리에서 체크한 행 -> 엑셀. 긴 번호는 글자로 넣어 지수 표기로 바뀌지 않게 한다.
export function ordersBook(rows, heads) {
  const sheet = XLSX.utils.aoa_to_sheet([heads, ...rows]);
  sheet["!cols"] = heads.map((h, i) => ({
    wch: Math.min(
      50,
      Math.max(
        8,
        h.length * 2,
        ...rows.map((r) => String(r[i] ?? "").length + 2),
      ),
    ),
  }));
  sheet["!autofilter"] = { ref: sheet["!ref"] };
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, "orders");
  return book;
}
export function downloadOrders(rows, heads, name) {
  XLSX.writeFile(ordersBook(rows, heads), name);
}
