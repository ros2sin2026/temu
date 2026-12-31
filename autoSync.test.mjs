import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { checkOff, keepWeb, syncPlan } from "./src/autoSync.js";
import { upload } from "./upload.mjs";

const logins = [
  { id: "one", stores: [{ no: 1, name: "A" }] },
  { id: "two", stores: [{ no: 2, name: "B" }] },
];
const shop = (name, no, fh) => ({ name, no, login: no, raw: [[fh]] });
const data = (tag) => ({
  latest: {
    accounts: [shop("A", 1, tag + "A"), shop("B", 2, tag + "B")],
    conflicts: [],
  },
  products: { A: tag, B: tag },
  sales: { A: [tag], B: [tag] },
  stock: { A: tag, B: tag },
});

test("자동 싱크: 기본은 전체, 끈 계정을 수집했거나 모두 끄면 올리지 않는다", () => {
  assert.deepEqual(syncPlan(logins, [], "one"), []);
  assert.deepEqual(syncPlan(logins, ["two"], "one"), ["B"]);
  assert.equal(syncPlan(logins, ["two"], "two"), null);
  assert.equal(syncPlan(logins, ["one", "two"]), null);
  assert.deepEqual(syncPlan([], [], undefined), []);
  assert.throws(() => checkOff(logins, ["none"]));
  assert.throws(() => checkOff(logins, undefined));
});

test("자동 싱크: 끈 계정은 웹 자료를 두고, 웹에 없으면 새로 올리지 않는다", () => {
  const out = keepWeb(data("new"), data("old"), ["B"]);
  assert.deepEqual(
    out.latest.accounts.map((a) => a.raw[0][0]),
    ["newA", "oldB"],
  );
  assert.deepEqual(out.products, { A: "new", B: "old" });
  const empty = { latest: null, products: {}, sales: {}, stock: {} };
  const first = keepWeb(data("new"), empty, ["B"]);
  assert.deepEqual(
    first.latest.accounts.map((a) => a.name),
    ["A"],
  );
  assert.deepEqual(first.stock, { A: "new" });
});

test("자동 싱크: 웹 자료를 못 읽으면 아무것도 덮어쓰지 않는다", async () => {
  const puts = {};
  let broken = true;
  const web = createServer(async (req, res) => {
    const name = req.url.slice(5);
    let text = "";
    for await (const chunk of req) text += chunk;
    if (name === "login") res.setHeader("Set-Cookie", "temu_session=x; Path=/");
    if (req.method === "PUT") puts[name] = JSON.parse(text);
    if (req.method === "GET" && broken) res.statusCode = 500;
    res.end(JSON.stringify(req.method === "GET" ? data("old")[name] : {}));
  });
  await new Promise((ok) => web.listen(0, "127.0.0.1", ok));
  try {
    const env = {
      CLOUD_URL: "http://127.0.0.1:" + web.address().port,
      ADMIN_PASSWORD: "x",
    };
    const texts = Object.fromEntries(
      Object.entries(data("new")).map(([k, v]) => [k, JSON.stringify(v)]),
    );
    await assert.rejects(
      upload(texts, env, () => {}, ["B"]),
      /읽기 실패/,
    );
    assert.deepEqual(puts, {});
    broken = false;
    await upload(texts, env, () => {}, ["B"]);
    assert.deepEqual(puts.sales, { A: ["new"], B: ["old"] });
    assert.deepEqual(
      puts.stores.accounts.map((a) => a.name),
      ["A", "B"],
    );
    await upload(texts, env, () => {});
    assert.deepEqual(puts.sales, { A: ["new"], B: ["new"] });
  } finally {
    web.close();
  }
});
