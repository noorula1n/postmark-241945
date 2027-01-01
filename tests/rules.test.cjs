const test = require("node:test"),
  assert = require("node:assert/strict");
const { parse, origin, explore, compile, plan } = require("../dist/logic");
const { visible } = require("../dist/mail");
const rule = (head, yes = [], no = []) => ({ id: "T", head, yes, no });
test("opposing literals rejected with position", () =>
  assert.throws(
    () => parse("X: SEAL <- WRIT & !WRIT"),
    /position \d+: duplicate or opposing/,
  ));
test("missing operand rejected", () =>
  assert.throws(() => parse("X: SEAL <- WRIT &"), /missing operand/));
test("circular support is not grounded", () =>
  assert.equal(
    origin(["COPY", "WRIT"], [rule("COPY", ["WRIT"]), rule("WRIT", ["COPY"])])
      .grounded,
    false,
  ));
test("cycle detected", () =>
  assert.equal(explore([], [rule("COPY", [], ["COPY"])]).cycle, true));
test("concurrent add survives remove in either order", () => {
  const n = (op, tag, seen = []) => ({ op, tag, seen, version: 1, text: "x" });
  const ops = [n("add", "a"), n("remove", "r", ["a"]), n("add", "b")];
  assert.deepEqual(visible(ops)[0].tags, ["b"]);
  assert.deepEqual(visible([...ops].reverse())[0].tags, ["b"]);
});
test("winning plan survives one loss on every start", () => {
  const best = plan()[0];
  if (!best) return;
  for (const lost of [null, ...best.ids])
    for (const s of require("../dist/logic").charter.starts)
      assert.ok(
        explore(s, compile(best.ids.filter((i) => i !== lost))).accepted,
      );
});
