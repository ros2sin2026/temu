import test from "node:test";
import assert from "node:assert/strict";
import { matchLogin, registerLogin, validId } from "./src/accounts.js";
const first = {
  id: "100",
  stores: ["Zibo A", "Zibo B", "C"].map((name, i) => ({ no: i + 1, name })),
};
test("finds the login whose stores are on screen", () => {
  const second = registerLogin([first], "200", ["Zibo D", "E"]);
  assert.deepEqual(second.stores, [
    { no: 4, name: "Zibo D" },
    { no: 5, name: "E" },
  ]);
  assert.equal(matchLogin([first, second], ["E", "Zibo D"]).id, "200");
  assert.equal(
    matchLogin([first, second], ["C", "Zibo B", "Zibo A"]).id,
    "100",
  );
});
test("stops on an unknown login or a changed store list", () => {
  assert.throws(() => matchLogin([first], ["X"]), /loginNew/);
  assert.throws(() => matchLogin([first], ["C"]), /loginChanged/);
  assert.throws(
    () => matchLogin([first], ["C", "Zibo A", "Zibo B", "X"]),
    /loginChanged/,
  );
});
test("never mixes the stores of two logins", () => {
  assert.throws(() => registerLogin([first], "200", ["C"]), /loginUsed/);
  assert.throws(() => registerLogin([first], "100", ["X"]), /loginOther/);
  assert.throws(() => registerLogin([first], "../x", ["X"]), /loginId/);
  assert.throws(() => registerLogin([first], "200", []), /stores/);
  assert.equal(validId("10000000000"), true);
});
test("keeps account numbers when a store is added", () => {
  assert.deepEqual(
    registerLogin([first], "100", ["New", "C", "Zibo A", "Zibo B"]).stores,
    [...first.stores, { no: 4, name: "New" }],
  );
});
