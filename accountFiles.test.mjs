import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  organizeAccounts,
  readLogins,
  readOff,
  writeLogin,
  writeOff,
} from "./accountFiles.mjs";

test("계정 정보와 싱크 설정을 로그인 ID 폴더로 나눈다", async () => {
  const base = await mkdtemp(join(tmpdir(), "temu-account-"));
  try {
    const one = { id: "one", stores: [{ no: 1, name: "A" }] };
    const two = { id: "two", stores: [{ no: 2, name: "B" }] };
    for (const l of [two, one])
      await writeFile(join(base, l.id + ".json"), JSON.stringify(l));
    await writeFile(join(base, ".sync.json"), '{"off":["two"]}');
    await writeFile(join(base, ".diag.json"), "{}");
    // 옮기기 전과 후에 같은 내용을 읽는다
    const before = await readLogins(base);
    assert.deepEqual(before, [one, two]);
    assert.deepEqual(await readOff(base, before), ["two"]);
    assert.equal(await organizeAccounts(base, before), 2);
    assert.deepEqual((await readdir(base)).sort(), [
      ".diag.json",
      "one",
      "two",
    ]);
    assert.deepEqual(await readLogins(base), before);
    assert.deepEqual(await readOff(base, before), ["two"]);
    assert.equal(await organizeAccounts(base, before), 0);
    // 새 계정은 켜진 상태로 시작한다
    const three = { id: "three", stores: [{ no: 3, name: "C" }] };
    await writeLogin(base, three);
    const all = await readLogins(base);
    assert.deepEqual(all, [one, two, three]);
    assert.deepEqual(await readOff(base, all), ["two"]);
    await writeOff(base, all, ["one"]);
    assert.deepEqual(await readOff(base, all), ["one"]);
    await writeFile(join(base, "one/account.json"), "{");
    await assert.rejects(readLogins(base), /loginFile/);
  } finally {
    await rm(base, { recursive: true });
  }
});
