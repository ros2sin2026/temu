import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { folderFor, listFiles, organize } from "./collections.mjs";

const at = "__2026-12-23-181228400";
const logins = [{ id: "one", stores: [{ no: 1, name: "A" }] }];

test("수집 파일을 계정 폴더로 옮기고, 덮어쓰거나 모르는 파일을 건드리지 않는다", async () => {
  const base = await mkdtemp(join(tmpdir(), "temu-files-"));
  const put = async (path, text = path) => {
    await mkdir(dirname(join(base, path)), { recursive: true });
    await writeFile(join(base, path), text);
  };
  const text = (path) => readFile(join(base, path), "utf8");
  try {
    const day = "A" + at + "__2026-12-12~2026-12-12.xlsx";
    await put("A" + at + ".xlsx");
    await put("B" + at + ".xlsx");
    await put("details/.diag-A.json");
    await put("sales/" + day);
    await put("sales/wrong-date/" + day, "wrong");
    await put("stock/A" + at + ".json", "old");
    await put("one/stock/A" + at + ".json", "new");
    await put("products/메모.txt");
    // 옮기기 전에도 예전 위치를 읽는다
    assert.equal((await listFiles(base, "orders")).length, 2);
    const { moved, kept } = await organize(base, logins);
    assert.equal(moved, 5);
    assert.equal(kept.length, 1);
    assert.equal(await text("one/orders/A" + at + ".xlsx"), "A" + at + ".xlsx");
    assert.equal(
      await text("one/details/.diag-A.json"),
      "details/.diag-A.json",
    );
    assert.equal(await text("one/sales/wrong-date/" + day), "wrong");
    assert.equal(await text("one/stock/A" + at + ".json"), "new");
    assert.equal(await text("stock/A" + at + ".json"), "old");
    assert.equal(await text("products/메모.txt"), "products/메모.txt");
    assert.deepEqual(
      (await listFiles(base, "sales")).map((f) => f.path),
      [join(base, "one/sales", day)],
    );
    assert.equal((await organize(base, logins)).moved, 0);
    // 등록하지 않은 판매점은 나중에 등록하면 그 계정으로 간다
    assert.ok(await text("_unregistered/orders/B" + at + ".xlsx"));
    const more = [...logins, { id: "two", stores: [{ no: 2, name: "B" }] }];
    assert.equal((await organize(base, more)).moved, 1);
    assert.ok(await text("two/orders/B" + at + ".xlsx"));
    assert.equal((await listFiles(base, "orders")).length, 2);
    assert.equal(
      await folderFor(base, more, "B", "stock"),
      join(base, "two/stock"),
    );
  } finally {
    await rm(base, { recursive: true });
  }
});
