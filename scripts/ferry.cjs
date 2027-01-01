const { login, request } = require("./rehearsal.cjs");
async function ferry() {
  const id = process.argv[2] || "wharf-" + Date.now();
  const path = "api/hearing/" + id;
  const clerk = await login("clerk"),
    inspector = await login("inspector");
  const s = await request(path, clerk, {
    key: crypto.randomUUID(),
    action: "open",
    start: 0,
    version: 0,
  });
  const text = "Read aloud",
    version = s.version;
  const add = () => ({
    tag: crypto.randomUUID(),
    op: "add",
    version,
    text,
    seen: [],
  });
  const original = add();
  const initial = await request(path + "/notes", inspector, original);
  const a = {
      tag: crypto.randomUUID(),
      op: "remove",
      version,
      text,
      seen: [original.tag],
    },
    b = add();
  const ops = process.argv[3] === "west" ? [b, a] : [a, b];
  const history = [initial];
  for (const op of ops)
    history.push(await request(path + "/notes", inspector, op));
  console.log(JSON.stringify({ id, ops, history }, null, 2));
}
ferry();
