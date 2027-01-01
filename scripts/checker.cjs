// Independent certificate checker: imports nothing from the application.
// Usage: node scripts/checker.cjs <charter.json> <claim.json>
const fs = require("node:fs");
const { createHash } = require("node:crypto");
function check(text, claim) {
  const charter = JSON.parse(text);
  const no = (at, reason) => ({ valid: false, at, reason });
  if (claim.revision !== createHash("sha256").update(text).digest("hex"))
    return no("revision", "certificate is for a different charter revision");
  if (
    !/^[01]+$/.test(claim.word) ||
    claim.word.length !== charter.letters.length
  )
    return no("word", "bad register word");
  const S = new Set(charter.letters.filter((l, i) => claim.word[i] === "1"));
  const rules = charter.rules.map((line) => {
    const [, id, head, body] = line.match(/^\s*(\w+)\s*:\s*(\w+)\s*<-(.*)$/);
    const terms =
      body.trim() === "TRUE" ? [] : body.split("&").map((t) => t.trim());
    return {
      id,
      head,
      pos: terms.filter((t) => t[0] !== "!"),
      neg: terms.filter((t) => t[0] === "!").map((t) => t.slice(1)),
    };
  });
  const fires = (r) =>
    r.pos.every((x) => S.has(x)) && r.neg.every((x) => !S.has(x));
  for (const l of charter.letters)
    if (rules.some((r) => r.head === l && fires(r)) !== S.has(l))
      return no("word", "not a fixed register at " + l);
  if (claim.kind === "grounded") {
    const kept = rules.filter((r) => r.neg.every((x) => !S.has(x)));
    const done = new Set();
    for (const [i, round] of (claim.rounds || []).entries()) {
      const before = new Set(done);
      for (const [j, step] of round.entries()) {
        const r = kept.find((k) => k.id === step.rule);
        const at = `rounds[${i}][${j}]`;
        if (!r) return no(at, "rule is unknown or discarded");
        if (r.head !== step.letter)
          return no(at, "rule does not derive this letter");
        if (!r.pos.every((x) => before.has(x)))
          return no(at, "requirement not derived earlier");
        done.add(step.letter);
      }
    }
    if (done.size !== S.size || [...S].some((x) => !done.has(x)))
      return no("rounds", "derivation does not produce the whole register");
    return { valid: true };
  }
  if (claim.kind === "ungrounded") {
    const U = new Set(claim.unsupported);
    if (!U.size) return no("unsupported", "set is empty");
    for (const u of U) {
      if (!S.has(u)) return no("unsupported", u + " is not present");
      for (const r of rules)
        if (r.head === u && fires(r) && !r.pos.some((x) => U.has(x)))
          return no(
            "unsupported",
            `${r.id} supports ${u} from outside the set`,
          );
    }
    return { valid: true };
  }
  return no("kind", "unknown claim kind");
}
module.exports = { check };
if (require.main === module) {
  const [charterFile, claimFile] = process.argv.slice(2);
  const verdict = check(
    fs.readFileSync(charterFile, "utf8"),
    JSON.parse(fs.readFileSync(claimFile, "utf8")),
  );
  console.log(JSON.stringify(verdict));
  process.exitCode = verdict.valid ? 0 : 1;
}
