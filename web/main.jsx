import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { Provider, useDispatch, useSelector } from "react-redux";
import { configureStore, createSlice } from "@reduxjs/toolkit";
import { enqueue, remove, pending } from "./queue";
import "bootstrap/dist/css/bootstrap.min.css";
import "./style.css";
const desk = createSlice({
  name: "desk",
  initialState: {},
  reducers: { load: (s, a) => ({ ...s, ...a.payload }) },
});
const store = configureStore({ reducer: desk.reducer });
function Office() {
  const dispatch = useDispatch(),
    { s, charter, events, notes, bulletins } = useSelector((x) => x);
  const [role, R] = useState("clerk"),
    [password, P] = useState(""),
    [id, I] = useState("quay"),
    [token, T] = useState(""),
    [at, A] = useState(""),
    [error, E] = useState(""),
    [busy, B] = useState(false),
    [page, G] = useState("Desk"),
    [start, S] = useState(0),
    [ids, D] = useState([]),
    [result, V] = useState(null),
    [plans, F] = useState([]),
    [note, N] = useState(""),
    [drafts, Q] = useState([]),
    [word, W] = useState(""),
    [proof, H] = useState(null);
  const path = "api/hearing/" + id;
  async function api(url, data) {
    const res = await fetch("/" + url, {
      method: data ? "POST" : "GET",
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
      },
      body: data && JSON.stringify(data),
    });
    const json = await res.json();
    if (!res.ok) throw Error(json.message || res.status);
    return json;
  }
  async function task(fn) {
    B(true);
    E("");
    try {
      await fn();
    } catch (e) {
      E(e.message);
    } finally {
      B(false);
    }
  }
  async function refresh() {
    const [s, charter, events, notes, bulletins] = await Promise.all([
      api(path + (at === "" ? "" : "?at=" + at)),
      api("api/charter"),
      api(path + "/events"),
      api(path + "/notes"),
      api(path + "/bulletins"),
    ]);
    dispatch(desk.actions.load({ s, charter, events, notes, bulletins }));
  }
  async function sync() {
    const list = (await pending()).filter(
      (x) => x.role === role && x.id === id,
    );
    for (const row of list) {
      await api(path + "/notes", row.payload);
      await remove(row.tag);
    }
    Q([]);
    await refresh();
  }
  async function annotate(text, op) {
    const tag = crypto.randomUUID(),
      seen = notes.visible.filter((n) => n.text === text).map((n) => n.tag);
    await enqueue({
      tag,
      id,
      role,
      payload: { tag, version: s.version, text, op, seen },
    });
    N("");
    Q((await pending()).filter((x) => x.role === role && x.id === id));
    if (navigator.onLine) await sync();
  }
  useEffect(() => {
    if (!token) return;
    task(refresh);
    const timer = setInterval(() => refresh().catch((e) => E(e.message)), 4500);
    const connect = () => task(sync);
    window.addEventListener("online", connect);
    return () => {
      clearInterval(timer);
      window.removeEventListener("online", connect);
    };
  }, [token, at]);
  const command = (action, extra = {}) =>
    task(async () => {
      await api(path, {
        action,
        ...extra,
        key: crypto.randomUUID(),
        version: s.version,
      });
      await refresh();
    });
  const alert = <div role="alert">{error}</div>;
  if (!token)
    return (
      <main className="login">
        <b>OFFICE OF TOMORROW / 01</b>
        <h1>Postmark</h1>
        <p>Temporal correspondence tribunal</p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            task(async () => {
              T((await api("login", { name: role, password })).token);
              P("");
            });
          }}
        >
          <label>
            Desk
            <select value={role} onChange={(e) => R(e.target.value)}>
              {["clerk", "inspector", "judge"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <label>
            Passphrase
            <input
              type="password"
              value={password}
              onChange={(e) => P(e.target.value)}
              required
            />
          </label>
          <label>
            Hearing
            <input value={id} onChange={(e) => I(e.target.value)} required />
          </label>
          <button>Enter office</button>
        </form>
        {alert}
      </main>
    );
  if (!s) return <main>Loading record…{alert}</main>;
  return (
    <main>
      <header>
        <b>
          POSTMARK / {id} / {role}
        </b>
        <button onClick={() => location.reload()}>Sign out</button>
      </header>
      <h1>{charter.title}</h1>
      <div className="bar">
        <strong>
          {s.phase} · v{s.version}
        </strong>
        <code>{s.bits}</code>
        <span>{s.alarm ? "Alarm" : "Clear"}</span>
        <select
          aria-label="Version"
          value={at}
          onChange={(e) => A(e.target.value)}
        >
          <option value="">Live register</option>
          {[0, ...events.map((e) => e.version)].map((x) => (
            <option key={x} value={x}>
              Version {x}
            </option>
          ))}
        </select>
      </div>
      <nav>
        {["Desk", "Laboratory", "Margins", "Journal"].map((x) => (
          <button key={x} aria-current={page === x} onClick={() => G(x)}>
            {x}
          </button>
        ))}
      </nav>
      {alert}
      {page === "Desk" && (
        <>
          <div className="slots">
            {charter.letters.map((x) => (
              <article key={x} className={s.letters.includes(x) ? "on" : ""}>
                <b>{x}</b>
                <div>{s.letters.includes(x) ? "Present" : "Absent"}</div>
                {s.enabled.includes(x) && s.phase === "Active" && (
                  <button
                    disabled={role !== "clerk" || busy || at !== ""}
                    onClick={() => command("deliver", { letter: x })}
                  >
                    Flip {x}
                  </button>
                )}
              </article>
            ))}
          </div>
          <fieldset disabled={busy || at !== ""}>
            {role === "clerk" && s.phase === "Closed" && (
              <>
                <select
                  aria-label="Opening"
                  onChange={(e) => S(+e.target.value)}
                >
                  {charter.starts.map((a, i) => (
                    <option value={i} key={i}>
                      {i} / {a.join(", ") || "Empty"}
                    </option>
                  ))}
                </select>
                <button onClick={() => command("open", { start })}>
                  Open hearing
                </button>
              </>
            )}
            {role === "inspector" && s.phase === "Active" && (
              <button onClick={() => command("seal")}>Seal transcript</button>
            )}
            {role === "judge" && s.phase === "Sealed" && (
              <button onClick={() => command("publish")}>
                Publish finding
              </button>
            )}
          </fieldset>
          <div className="columns">
            <section>
              <h2>Standing orders</h2>
              {charter.rules.map((r) => (
                <div key={r}>
                  <code>{r}</code>
                </div>
              ))}
            </section>
            <section>
              <h2>Delivery trace</h2>
              {s.trace.map((v, i) => (
                <div key={i}>
                  {i} · <code>{v}</code>
                </div>
              ))}
              <p>Unexplained · {s.proof.unexplained.join(", ") || "—"}</p>
            </section>
          </div>
        </>
      )}
      {page === "Laboratory" && (
        <>
          <section>
            <h2>Permit selection</h2>
            {charter.permits.map((p) => (
              <button
                key={p.id}
                aria-current={ids.includes(p.id)}
                onClick={() =>
                  D(
                    ids.includes(p.id)
                      ? ids.filter((i) => i !== p.id)
                      : [...ids, p.id],
                  )
                }
              >
                {p.id} / {p.add ? "add " + p.add : "cut " + p.cut} / {p.cost}
              </button>
            ))}
            <p>Selected · {ids.join(", ") || "none"}</p>
            <button
              onClick={() =>
                task(async () =>
                  V(await api(path + "/analysis?permits=" + ids.join(","))),
                )
              }
            >
              Explore
            </button>
            <button
              onClick={() => task(async () => F(await api(path + "/plan")))}
            >
              Compare plans
            </button>
            {plans.map((p) => (
              <div key={p.ids.join()}>
                {p.ids.join(" + ")} · cost {p.cost}
              </div>
            ))}
            <label>
              Register word
              <input
                value={word}
                onChange={(e) => W(e.target.value)}
                placeholder={s.bits}
              />
            </label>
            <button
              onClick={() =>
                task(async () =>
                  H(await api(path + "/check", { bits: word, permits: ids })),
                )
              }
            >
              Inspect
            </button>
            {proof && <pre>{JSON.stringify(proof, null, 2)}</pre>}
          </section>
          {result && (
            <section>
              <h2>Fixed registers · {result.fixed.length}</h2>
              {result.fixed.map((x) => (
                <div key={x.bits}>
                  <code>{x.bits}</code> /{" "}
                  {x.proof.unexplained.join(", ") || "Grounded"}
                </div>
              ))}
              {result.runs.map((r, i) => (
                <details key={i}>
                  <summary>
                    Start {i} · {r.states.length} states · {r.edges.length}{" "}
                    edges · {r.accepted ? "Accepted" : "Review"}
                  </summary>
                  {r.edges.map((e, j) => (
                    <div key={j}>
                      <code>
                        {e.from} → {e.to}
                      </code>{" "}
                      / {e.letter}
                    </div>
                  ))}
                </details>
              ))}
              <Download title="analysis" data={result} />
            </section>
          )}
        </>
      )}
      {page === "Margins" && (
        <section>
          <h2>Margin notes</h2>
          <label>
            Annotation
            <input
              value={note}
              maxLength={90}
              onChange={(e) => N(e.target.value)}
            />
          </label>
          <button
            disabled={!note.trim()}
            onClick={() => task(() => annotate(note, "add"))}
          >
            Add note
          </button>
          <button onClick={() => task(sync)}>Sync drafts</button>
          {drafts.map((r) => (
            <p key={r.tag}>Queued · {r.payload.text}</p>
          ))}
          {notes.visible.map((n) => (
            <p key={n.tag}>
              v{n.version} · {n.text}{" "}
              <button onClick={() => task(() => annotate(n.text, "remove"))}>
                Remove
              </button>
            </p>
          ))}
        </section>
      )}
      {page === "Journal" && (
        <section>
          <h2>Hearing journal</h2>
          <Download title={id} data={events} />
          {events.map((e) => (
            <div key={e.version}>
              <button onClick={() => A(String(e.version))}>v{e.version}</button>
              {e.actor} / {e.command.action} {e.command.letter} /{" "}
              {e.snapshot.letters.join(" ")}
            </div>
          ))}
          <p>Press bulletins · {bulletins.length}</p>
        </section>
      )}
    </main>
  );
}
function Download({ title, data }) {
  return (
    <a
      download={title + ".json"}
      href={
        "data:application/json;charset=utf-8," +
        encodeURIComponent(JSON.stringify(data, null, 2))
      }
    >
      Export JSON
    </a>
  );
}
createRoot(document.getElementById("root")).render(
  <Provider store={store}>
    <Office />
  </Provider>,
);
