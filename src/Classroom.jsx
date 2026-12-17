import { useState } from "react";
import { seedFor, makeCase, balances, money } from "./lib/cases";
export async function request(payload) {
  const r = await fetch("/classroom", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!r.ok) throw Error();
  return r.json();
}
export function Room({ teacher, onJoin, onClose }) {
  const [code, C] = useState(""),
    [seat, S] = useState(1),
    [secret, K] = useState(""),
    [results, R] = useState(null),
    [error, E] = useState(""),
    [support, H] = useState(false);
  async function run(action) {
    E("");
    try {
      const data = await request({ action, code, seat, secret, support });
      if (action === "create") {
        C(data.code);
        K(data.secret);
        R([]);
      }
      if (action === "dashboard") R(data.results);
      if (action === "join") onJoin({ ...data, code, seat, mode: "Classroom" });
    } catch {
      E(
        "Class service unavailable or details incorrect. Check the code and use the classroom server. Offline copies support tutorial and practice.",
      );
    }
  }
  const current = makeCase(seedFor(code, seat));
  const totals = {};
  results?.forEach((r) =>
    Object.entries(r.errors).forEach(
      ([k, v]) => (totals[k] = (totals[k] || 0) + v),
    ),
  );
  return (
    <dialog open className="room">
      <button onClick={onClose}>Back</button>
      <h2>{teacher ? "Instructor workspace" : "Join a class"}</h2>
      {teacher && (
        <>
          <label>
            <input
              type="checkbox"
              checked={support}
              onChange={(e) => H(e.target.checked)}
            />{" "}
            Show debit and credit guide throughout class
          </label>
          <button onClick={() => run("create")}>Create a new class</button>
          <p>
            Share only the class code. Save your private key for reopening the
            dashboard. Classes expire after seven days.
          </p>
        </>
      )}
      <label>
        Class code
        <input
          value={code}
          onChange={(e) => {
            C(e.target.value.toUpperCase().trim());
            R(null);
          }}
        />
      </label>
      {teacher && (
        <label>
          Private instructor key
          <input
            value={secret}
            onChange={(e) => {
              K(e.target.value);
              R(null);
            }}
          />
        </label>
      )}
      <label>
        Anonymous seat (1–999)
        <input
          type="number"
          min="1"
          max="999"
          value={seat || ""}
          onChange={(e) => S(Number(e.target.value))}
        />
      </label>
      {!teacher && (
        <p>
          Use your assigned seat. On the report page you can share your scores,
          hint count, errors, decision and feedback with the instructor. Each
          seat keeps its latest submission.
        </p>
      )}
      <button onClick={() => run(teacher ? "dashboard" : "join")}>
        {teacher ? "Open or refresh dashboard" : "Join and start pre-test"}
      </button>
      <p role="alert">{error}</p>
      {teacher && results && (
        <>
          <h3>{results.length} reports received</h3>
          {results.length > 0 && (
            <>
              <p>
                Average gain{" "}
                {(
                  results.reduce((s, r) => s + r.postScore - r.preScore, 0) /
                  results.length
                ).toFixed(1)}{" "}
                out of 5
              </p>
              <p>
                {Object.entries(totals)
                  .map(([k, v]) => k.replaceAll("_", " ") + " × " + v)
                  .join(" · ")}
              </p>
              {results.map((r) => (
                <p key={r.seat}>
                  Seat {r.seat} · {r.preScore}/5 → {r.postScore}/5 · Hints used{" "}
                  {r.hintsUsed} · {r.crisisChoice} · {r.feedback}
                </p>
              ))}
            </>
          )}
          <h3>
            Seat {seat} · {current.company}
          </h3>
          <p>
            Allow 5 minutes for the pre-test, 30 for entries, 10 for the crisis,
            7 for collection and post-test, and 8 for discussion. Ask which
            evidence establishes payment and when revenue was earned.
          </p>
          <details>
            <summary>Instructor key and common mistakes</summary>
            {current.events.map((e, i) => (
              <p key={e.id}>
                {i + 1}.{" "}
                {e.solution
                  ?.map((l) => l.side + " " + l.account + " " + money(l.amount))
                  .join(" · ") || "Negotiate with both creditors"}
                <br />
                {e.commonMistake}
              </p>
            ))}
            {current.events[7].choices.map((c) => {
              const s = balances(current.events, current.accounts, c.id).at(-1);
              return (
                <p key={c.id}>
                  {c.title} · Closing cash {money(s.values.Cash)}, assets{" "}
                  {money(s.assets)}, liabilities {money(s.liabilities)}, equity{" "}
                  {money(s.equity)}
                </p>
              );
            })}
          </details>
          <button onClick={() => window.print()}>
            Print student worksheet
          </button>
          <article className="worksheet">
            <h2>
              {current.company} · Seat {seat}
            </h2>
            {current.events.map((e, i) => (
              <section key={e.id}>
                {i + 1}. {e.story} {e.prompt}{" "}
                {e.choices?.map((c) => c.title).join(" / ")}
              </section>
            ))}
          </article>
        </>
      )}
    </dialog>
  );
}
