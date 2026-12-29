import { test } from "node:test";
import assert from "node:assert/strict";
import { verifyStore } from "./src/verify.js";
const row = (n, c = "2026-12-10 10:00:00") => [n, c, "已收货", null, "仓"];
const known = new Map([
  ["Zibo", { ids: new Set(["FH1", "FH2"]), last: "2026-12-15 10:00:00" }],
  ["Fuyuan", { ids: new Set(["FH8", "FH9"]), last: "2026-12-15 10:00:00" }],
]);
test("accepts a file that overlaps its own store", () => {
  assert.deepEqual(verifyStore([row("FH2"), row("FH3")], known, "Zibo"), {
    name: "Zibo",
    matched: 1,
  });
});
test("rejects a file that contains another store's shipments", () => {
  assert.throws(
    () => verifyStore([row("FH2"), row("FH9")], known, "Zibo"),
    /wrongStore: Fuyuan 1/,
  );
});
test("rejects a same-period file with no shipment in common", () => {
  assert.throws(() => verifyStore([row("FH5")], known, "Zibo"), /wrongStore/);
  // 이전 수집 이후 새 발송서만 있으면 통과
  assert.equal(
    verifyStore([row("FH5", "2026-12-16 09:00:00")], known, "Zibo").name,
    "Zibo",
  );
});
test("accepts older pages only after page 1 and never another store's", () => {
  assert.equal(verifyStore([row("FH5")], known, "Zibo", true).name, "Zibo");
  assert.throws(
    () => verifyStore([row("FH9")], known, "Zibo", true),
    /wrongStore: Fuyuan 1/,
  );
  assert.throws(
    () => verifyStore([row("FH5")], known, "ZhouCun", true),
    /wrongStore/,
  );
});
test("first collection of a new store is accepted", () => {
  assert.equal(verifyStore([row("FH5")], known, "ZhouCun").name, "ZhouCun");
});
test("manual export is assigned to the only overlapping store", () => {
  assert.equal(verifyStore([row("FH8"), row("FH7")], known).name, "Fuyuan");
  assert.equal(verifyStore([row("FH7")], known).name, null);
  assert.throws(
    () => verifyStore([row("FH1"), row("FH8")], known),
    /wrongStore/,
  );
});
