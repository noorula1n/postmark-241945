import { readFileSync } from "node:fs";
import { BadRequestException } from "@nestjs/common";
export type Permit = { id: string; cost: number; cut?: string; add?: string };
export type Charter = {
  title: string;
  letters: string[];
  rules: string[];
  starts: string[][];
  required: string[];
  forbidden: string[];
  alarm: string[];
  permits: Permit[];
};
export const charter: Charter = JSON.parse(
  readFileSync(process.env.CHARTER_FILE || "data/quay.json", "utf8"),
);
export type Rule = { id: string; head: string; yes: string[]; no: string[] };
export function parse(line: string): Rule {
  const match = /^([A-Z][A-Z0-9]*):\s*([A-Z]+)\s*<-\s*(.*)$/.exec(line.trim());
  if (!match) throw new BadRequestException("Invalid rule");
  const [, id, head, body] = match;
  const terms = body === "TRUE" ? [] : body.split("&").map((t) => t.trim());
  if (
    !charter.letters.includes(head) ||
    terms.some((x) => !charter.letters.includes(x.replace(/^!/, "")))
  )
    throw new BadRequestException("Unknown letter");
  return {
    id,
    head,
    yes: terms.filter((t) => !t.startsWith("!")),
    no: terms.filter((t) => t.startsWith("!")).map((t) => t.slice(1)),
  };
}
export function compile(ids: string[] = []) {
  const ps = ids.map((id) => charter.permits.find((p) => p.id === id));
  if (ps.some((p) => !p)) throw new BadRequestException("Unknown permit");
  const rules = charter.rules
    .map(parse)
    .filter((r) => !ps.some((p) => p?.cut === r.id));
  for (const p of ps)
    if (p?.add) rules.push({ id: "+" + p.id, head: p.add, yes: [], no: [] });
  return rules;
}
export const key = (a: string[]) =>
  charter.letters.map((l) => (a.includes(l) ? "1" : "0")).join("");
export const decode = (s: string) =>
  charter.letters.filter((l, i) => s[i] === "1");
export function fires(r: Rule, a: string[]) {
  return r.yes.every((x) => a.includes(x)) && r.no.every((x) => !a.includes(x));
}
export function enabled(a: string[], rules: Rule[]) {
  const heads = new Set(rules.filter((r) => fires(r, a)).map((r) => r.head));
  return charter.letters.filter((l) => heads.has(l) !== a.includes(l));
}
export function flip(a: string[], l: string) {
  return charter.letters.filter((x) => a.includes(x) !== (x === l));
}
export function origin(a: string[], rules: Rule[]) {
  const layers: string[][] = [];
  let seen: string[] = [];
  for (;;) {
    const next = a.filter(
      (x) =>
        !seen.includes(x) && rules.some((r) => r.head === x && fires(r, seen)),
    );
    if (!next.length) break;
    layers.push(next);
    seen = seen.concat(next);
  }
  return { layers, unexplained: a.filter((x) => !seen.includes(x)) };
}
export function report(a: string[], rules: Rule[]) {
  const changes = enabled(a, rules),
    proof = origin(a, rules);
  return {
    bits: key(a),
    enabled: changes,
    proof,
    terminal: changes.length === 0,
    alarm: charter.alarm.every((x) => a.includes(x)),
    goal:
      charter.required.every((x) => a.includes(x)) &&
      !charter.forbidden.some((x) => a.includes(x)),
  };
}
export function catalogue(rules: Rule[]) {
  const fixed = [];
  for (let i = 0; i < 2 ** charter.letters.length; i++) {
    const a = decode(i.toString(2).padStart(charter.letters.length, "0"));
    if (!enabled(a, rules).length) fixed.push(report(a, rules));
  }
  return fixed;
}
export function explore(start: string[], rules: Rule[]) {
  const frontier = [key(start)],
    seen = new Set<string>(frontier),
    edges: { from: string; to: string; letter: string }[] = [],
    terminal: string[] = [],
    alarms: string[] = [];
  const distance = new Map([[frontier[0], 0]]);
  let cycle = false;
  for (const from of frontier) {
    const a = decode(from),
      r = report(a, rules);
    if (r.alarm) alarms.push(from);
    if (r.terminal) terminal.push(from);
    for (const letter of r.enabled) {
      const to = key(flip(a, letter));
      edges.push({ from, to, letter });
      if (seen.has(to)) {
        if (distance.get(to)! < distance.get(from)!) cycle = true;
        continue;
      }
      seen.add(to);
      distance.set(to, distance.get(from)! + 1);
      frontier.push(to);
    }
  }
  const valid = terminal.every((t) => {
    const r = report(decode(t), rules);
    return r.goal && !r.proof.unexplained.length;
  });
  return {
    start: key(start),
    states: frontier,
    edges,
    terminal,
    alarms,
    cycle,
    depth: Math.max(...distance.values()),
    accepted: valid && !cycle && !alarms.length && terminal.length > 0,
  };
}
export function analyse(ids: string[] = []) {
  const rules = compile(ids),
    fixed = catalogue(rules),
    runs = charter.starts.map((a) => explore(a, rules));
  return { fixed, runs, accepted: runs.every((r) => r.accepted) };
}
export function plan() {
  const answers = [];
  for (let mask = 0; mask < 2 ** charter.permits.length; mask++) {
    const chosen = charter.permits.filter((p, i) => mask & (1 << i));
    const ids = chosen.map((p) => p.id),
      cost = chosen.reduce((a, p) => a + p.cost, 0);
    const trials = [ids, ...ids.map((x) => ids.filter((y) => y !== x))];
    if (
      trials.every(
        (batch) => explore(charter.starts[0], compile(batch)).accepted,
      )
    )
      answers.push({ ids, cost });
  }
  return answers
    .sort(
      (a, b) => a.cost - b.cost || a.ids.join("").localeCompare(b.ids.join("")),
    )
    .slice(0, 8);
}
