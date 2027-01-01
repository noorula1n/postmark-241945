const fs = require("node:fs");
const [file = "data/quay.json", action = "summary", ...args] =
  process.argv.slice(2);
process.env.CHARTER_FILE = file;
const {
  charter,
  analyse,
  plan,
  compile,
  report,
  decode,
  parse,
} = require("../dist/logic");
function execute() {
  switch (action) {
    case "rules":
      return charter.rules.map(parse);
    case "plan":
      return plan();
    case "word": {
      const [word, ...ids] = args;
      if (!word || word.length !== charter.letters.length || /[^01]/.test(word))
        throw Error("Enter one bit per letter");
      return report(decode(word), compile(ids));
    }
    case "graph":
      return analyse(args);
    case "summary": {
      const { fixed, runs, accepted } = analyse(args);
      return {
        title: charter.title,
        accepted,
        fixed: fixed.map((v) => v.bits),
        runs: runs.map((r) => ({
          initial: r.start,
          states: r.states.length,
          transitions: r.edges.length,
          terminal: r.terminal,
          accepted: r.accepted,
        })),
      };
    }
    default:
      throw Error("Unknown action");
  }
}
console.log(JSON.stringify(execute(), null, 2));
