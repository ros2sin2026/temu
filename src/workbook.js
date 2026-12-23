import * as XLSX from "xlsx";
import { fromSheet } from "./model.js";
export function parseExcel(bytes, L) {
  const book = XLSX.read(bytes, { type: "array" });
  return fromSheet(
    XLSX.utils.sheet_to_json(book.Sheets[book.SheetNames[0]], {
      header: 1,
      raw: false,
      defval: null,
    }),
    L,
  );
}
