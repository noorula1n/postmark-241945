const test = require("node:test"),
  assert = require("node:assert/strict");
const {
  key,
  decode,
  compile,
  enabled,
  flip,
  parse,
  fires,
  explore,
  charter,
} = require("../dist/logic");
const { opening, decide } = require("../dist/hearing");
const { visible } = require("../dist/mail");
test("alphabet", () =>
  assert.deepEqual(decode(key(charter.letters)), charter.letters));
test("empty office", () => assert.ok(!key([]).includes("1")));
test("double flip", () => assert.deepEqual(flip(flip([], "COPY"), "COPY"), []));
test("copy rule", () => assert.ok(fires(parse("X: COPY <- WRIT"), ["WRIT"])));
test("unknown letter", () => assert.throws(() => parse("X: BAD <- TRUE")));
test("no rules", () => assert.deepEqual(enabled([], []), []));
test("reachable root", () =>
  assert.ok(explore([], compile()).states.includes(key([]))));
test("open", () => {
  const s = opening();
  assert.equal(
    decide(s, { action: "open", version: 0 }, "clerk").phase,
    "Active",
  );
  assert.equal(s.version, 0);
});
test("desk separation", () =>
  assert.throws(() =>
    decide(opening(), { action: "open", version: 0 }, "judge"),
  ));
test("margin", () =>
  assert.equal(visible([{ op: "add", tag: "a", text: "Review" }]).length, 1));
