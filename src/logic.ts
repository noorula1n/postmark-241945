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
export function parse(line: string, n = 1): Rule {
  const fail = (at: number, why: string): never => {
    throw new BadRequestException(`Rule ${n}, position ${at + 1}: ${why}`);
  };
  const m =
    /^([ \t]*([A-Z][A-Z0-9]{0,11})[ \t]*:[ \t]*)([A-Z]+)([ \t]*<-)(.*)$/.exec(
      line,
    );
  if (!m) return fail(0, "expected ID: HEAD <- BODY");
  const [, lead, id, head, arrow, body] = m;
  if (!charter.letters.includes(head))
    fail(lead.length, "unknown head " + head);
  const yes: string[] = [],
    no: string[] = [];
  let at = lead.length + head.length + arrow.length;
  if (body.trim() !== "TRUE") {
    const parts = body.split("&");
    if (parts.length > 4) fail(at, "more than four literals");
    for (const part of parts) {
      const t = part.trim(),
        name = t.replace(/^!/, "");
      if (!charter.letters.includes(name))
        fail(at, t ? "unknown literal " + t : "missing operand");
      if (yes.includes(name) || no.includes(name))
        fail(at, "duplicate or opposing literal " + name);
      (t.startsWith("!") ? no : yes).push(name);
      at += part.length + 1;
    }
  }
  return { id, head, yes, no };
}
export function compile(ids: string[] = []) {
  const ps = ids.map((id) => charter.permits.find((p) => p.id === id));
  if (ps.some((p) => !p)) throw new BadRequestException("Unknown permit");
  const all = charter.rules.map((line, i) => parse(line, i + 1));
  if (new Set(all.map((r) => r.id)).size !== all.length)
    throw new BadRequestException("Duplicate rule identifier");
  const rules = all.filter((r) => !ps.some((p) => p?.cut === r.id));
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
  // Reduct: negative tests are settled against the register a and stay fixed.
  const reduct = rules.filter((r) => r.no.every((x) => !a.includes(x)));
  const layers: string[][] = [];
  const seen: string[] = [];
  for (;;) {
    const next = charter.letters.filter(
      (x) =>
        !seen.includes(x) &&
        reduct.some(
          (r) => r.head === x && r.yes.every((y) => seen.includes(y)),
        ),
    );
    if (!next.length) break;
    layers.push(next);
    seen.push(...next);
  }
  return {
    layers,
    unexplained: a.filter((x) => !seen.includes(x)),
    grounded: seen.length === a.length && seen.every((x) => a.includes(x)),
  };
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
  for (const from of frontier) {
    const a = decode(from),
      r = report(a, rules);
    if (r.alarm) alarms.push(from);
    if (r.terminal) terminal.push(from);
    for (const letter of r.enabled) {
      const to = key(flip(a, letter));
      edges.push({ from, to, letter });
      if (seen.has(to)) continue;
      seen.add(to);
      frontier.push(to);
    }
  }
  // Depth-first search: a back edge is a cycle; rank is the longest run to a terminal.
  const ranks: Record<string, number> = {};
  const open = new Set<string>();
  let cycle = false;
  const rank = (w: string): number => {
    if (w in ranks) return ranks[w];
    if (open.has(w)) {
      cycle = true;
      return 0;
    }
    open.add(w);
    const next = edges.filter((e) => e.from === w).map((e) => rank(e.to) + 1);
    open.delete(w);
    return (ranks[w] = Math.max(0, ...next));
  };
  const depth = rank(key(start));
  const valid = terminal.every((t) => {
    const r = report(decode(t), rules);
    return r.goal && r.proof.grounded;
  });
  return {
    start: key(start),
    states: frontier,
    edges,
    terminal,
    alarms,
    cycle,
    depth: cycle ? null : depth,
    ranks: cycle ? null : ranks,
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
  const answers: { ids: string[]; cost: number; longest: number }[] = [];
  for (let mask = 0; mask < 2 ** charter.permits.length; mask++) {
    const chosen = charter.permits.filter((p, i) => mask & (1 << i));
    const ids = chosen.map((p) => p.id).sort(),
      cost = chosen.reduce((a, p) => a + p.cost, 0);
    const trials = [ids, ...ids.map((x) => ids.filter((y) => y !== x))];
    const runs = trials.flatMap((batch) => {
      const rules = compile(batch);
      return charter.starts.map((a) => explore(a, rules));
    });
    if (runs.every((r) => r.accepted))
      answers.push({
        ids,
        cost,
        longest: Math.max(...runs.map((r) => r.depth!)),
      });
  }
  return answers
    .sort(
      (a, b) =>
        a.cost - b.cost ||
        a.longest - b.longest ||
        a.ids.length - b.ids.length ||
        (a.ids.join() < b.ids.join() ? -1 : 1),
    )
    .slice(0, 8);
}
