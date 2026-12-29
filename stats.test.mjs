import test from "node:test";
import assert from "node:assert/strict";
import {
  createdRange,
  dayRuns,
  productRange,
  salesRange,
  savedFile,
} from "./src/stats.js";
test("reads store, time and period from saved file names", () => {
  assert.deepEqual(
    savedFile("A Shop__2026-12-24-141600224__2026-12-23~2026-12-23.xlsx"),
    {
      name: "A Shop",
      at: "2026-12-24 14:16:00",
      period: "2026-12-23~2026-12-23",
    },
  );
  assert.equal(savedFile("A__2026-12-24-141600224.json").period, "");
  assert.equal(savedFile(".diag-A.json"), null);
});
test("finds the created range of shipments", () => {
  assert.deepEqual(
    createdRange([
      ["FH2", "2026-12-10 10:00:00"],
      ["FH1", "2026-12-02 09:00:00"],
      ["FH3", ""],
    ]),
    { from: "2026-12-02", to: "2026-12-10" },
  );
  assert.deepEqual(createdRange([]), { from: "", to: "" });
});
test("uses the product creation time and groups missing days", () => {
  assert.deepEqual(
    productRange([{ c: "2026-03-05 11:00:00" }, { c: "2025-12-01 08:00:00" }]),
    { from: "2025-12-01", to: "2026-03-05" },
  );
  assert.deepEqual(dayRuns(["2026-11-30", "2026-12-01", "2026-12-04"]), [
    ["2026-11-30", "2026-12-01"],
    ["2026-12-04", "2026-12-04"],
  ]);
});
test("lists the sales days still missing up to yesterday", () => {
  const day = (d) => ({
    period: d + "~" + d,
    rows: 1,
    file: "A__2026-12-20-100000000__" + d + "~" + d + ".xlsx",
  });
  const files = [day("2026-12-10"), day("2026-12-12")];
  assert.deepEqual(salesRange(files, "2026-12-14", ["2026-12-13"]), {
    from: "2026-12-10",
    to: "2026-12-12",
    days: 2,
    missing: ["2026-12-11", "2026-12-14"],
  });
  assert.deepEqual(salesRange([], "2026-12-14").missing, []);
});
