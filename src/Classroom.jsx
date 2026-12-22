import { AuditResults } from "./AuditResults";
import { useState, useEffect } from "react";
import { seedFor, makeCase, balances, money } from "./lib/cases";
// Retry only the read-only probe. Replaying a classroom POST could create
// two rooms if the response was lost after the first write.
let readiness;
async function waitForClassroom() {
  const deadline = Date.now() + 90000;
  while (Date.now() < deadline) {
    try {
      const response = await fetch("/healthz", {
        cache: "no-store",
        signal: AbortSignal.timeout(15000),
      });
      if (response.ok && (await response.text()).trim() === "ok") return;
    } catch {
      // The server may still be starting.
    }
    await new Promise((resolve) => setTimeout(resolve, 2500));
  }
  throw Error("The classroom server is taking longer than usual. Please try again.");
}

export async function request(payload) {
  if (import.meta.env.VITE_CLASSROOM_WARMUP === "true") {
    readiness ??= waitForClassroom().finally(() => {
      readiness = undefined;
    });
    await readiness;
  }
  let r;
  try {
    r = await fetch("/classroom", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch {
    throw Error(
      "Cannot reach the classroom server. Open the app from the server address your instructor shared.",
    );
  }
  if (!r.headers.get("content-type")?.includes("application/json"))
    throw Error(
      "The classroom server is unavailable. Please try again shortly.",
    );
  const data = await r.json();
  if (!r.ok) throw Error(data.error || "Classroom request failed.");
  return data;
}
export function Room({ teacher, onJoin, onClose }) {
  const [code, C] = useState(""),
    [seat, S] = useState(1),
    [secret, K] = useState(""),
    [results, R] = useState(null),
    [error, E] = useState(""),
    [support, H] = useState(false);
  const [busy, B] = useState(false);
  const [reveal, setReveal] = useState(false);
  const [commitFirst, setCommitFirst] = useState(false);
  const [auditStartAfter, setAuditStartAfter] = useState(2);
  const [hard, setHard] = useState(false);
  const [auto, setAuto] = useState(true);
  const [projector, setProjector] = useState(false);
  const [teacherStep, setTeacherStep] = useState("setup");
  useEffect(() => {
    if (!teacher || !auto || results === null || !code || !secret) return;
    const timer = setInterval(() => run("dashboard"), 15000);
    return () => clearInterval(timer);
  }, [teacher, auto, code, secret, results !== null]);
  async function run(action) {
    E("");
    B(true);
    try {
      const storageKey = `books-class-seat-${code}`;
      let token = action === "join" ? localStorage.getItem(storageKey) : null;
      if (action === "join" && !token) {
        // randomUUID needs HTTPS, but students can join over local Wi-Fi.
        token = Array.from(crypto.getRandomValues(new Uint8Array(18)), (byte) =>
          byte.toString(16).padStart(2, "0"),
        ).join("");
        localStorage.setItem(storageKey, token);
      }
      const data = await request({
        action,
        code,
        seat: action === "join" ? 0 : seat,
        token,
        secret,
        support,
        reveal,
        hard,
        commitFirst,
        auditStartAfter,
      });
      if (action === "create") {
        C(data.code);
        K(data.secret);
        R([]);
        setTeacherStep("created");
      }
      if (action === "dashboard") {
        R(data.results);
        H(data.support);
        setReveal(data.reveal);
        setHard(data.hard);
        setCommitFirst(data.commitFirst);
        setAuditStartAfter(data.auditStartAfter);
      }
      if (action === "join") {
        S(data.seat);
        onJoin({ ...data, code, mode: "Classroom" });
      }
    } catch (error) {
      E(error.message);
    } finally {
      B(false);
    }
  }
  const current = makeCase(
    seedFor(code, Number.isInteger(seat) && seat > 0 && seat <= 999 ? seat : 1),
    null,
    support ? "guided" : hard ? "hard" : "standard",
    auditStartAfter,
  );
  const totals = {};
  results?.forEach((r) =>
    Object.entries(r.errors).forEach(
      ([k, v]) => (totals[k] = (totals[k] || 0) + v),
    ),
  );
  if (location.protocol === "file:")
    return (
      <dialog open className="room" aria-label="Classroom needs a server">
        <button onClick={onClose}>Back to home</button>
        <h2>Classroom needs the local server</h2>
        <p>
          This standalone file runs the tutorial and practice. It cannot create
          a shared class or accept class codes.
        </p>
        <p>
          From the project folder, run <code>npm run dev</code>, then open the
          localhost address shown in the terminal. Create the class there before
          sharing its code with learners.
        </p>
      </dialog>
    );
  return (
    <dialog
      open
      aria-label={teacher ? "Instructor workspace" : "Join a class"}
      className={`room ${projector ? "projector" : ""}`}
    >
      <button onClick={onClose}>Back</button>
      <h2>{teacher ? "Instructor workspace" : "Join a class"}</h2>
      {teacher && !projector && teacherStep === "setup" && (
        <>
          <label>
            Class difficulty{" "}
            <select
              disabled={results !== null}
              value={support ? "guided" : hard ? "hard" : "standard"}
              onChange={(e) => {
                H(e.target.value === "guided");
                setHard(e.target.value === "hard");
              }}
            >
              <option value="guided">Foundation · simpler event mix</option>
              <option value="standard">Mixed · compound entries</option>
              <option value="hard">Hard · advanced event mix</option>
            </select>
          </label>
          <label>
            <input
              type="checkbox"
              disabled={results !== null}
              checked={reveal}
              onChange={(e) => setReveal(e.target.checked)}
            />{" "}
            Allow worked entries after two attempts
          </label>
          <label>
            <input
              type="checkbox"
              checked={commitFirst}
              onChange={(e) => setCommitFirst(e.target.checked)}
            />{" "}
            Commit own entry before seeing the advisor
          </label>
          <label>
            Start audits after entries{" "}
            <select
              aria-label="Start audits after entries"
              value={auditStartAfter}
              onChange={(e) => setAuditStartAfter(Number(e.target.value))}
            >
              <option value={0}>
                0 · An early correct audit can build trust
              </option>
              <option value={1}>1</option>
              <option value={2}>2 · Recommended</option>
            </select>
          </label>
          <button disabled={busy} onClick={() => run("create")}>
            Create a new class
          </button>
          <button onClick={() => setTeacherStep("reopen")}>
            Reopen an existing class
          </button>
          <p>
            Share only the class code. Save your private key for reopening the
            dashboard. Classes expire after seven days.
          </p>
          <p className="classroom-server-note">
            Students must open this app from the same running classroom server.
            A localhost or 127.0.0.1 address works only on this computer.
          </p>
        </>
      )}
      {teacher && teacherStep !== "setup" && !projector && (
        <button
          onClick={() => {
            setTeacherStep("setup");
            R(null);
            C("");
            K("");
          }}
        >
          Set up another class
        </button>
      )}
      <div hidden={projector || (teacher && teacherStep === "setup")}>
        {teacher && teacherStep === "created" && (
          <div className="class-created" role="status">
            <h3>✓ Class created</h3>
            <p>
              Share this class code with students: <strong>{code}</strong>
            </p>
            <button onClick={() => navigator.clipboard?.writeText(code)}>
              Copy class code
            </button>
            <p>
              Save this private instructor key to reopen the dashboard:{" "}
              <strong>{secret}</strong>
            </p>
            <p>Students also need this app address: {location.origin}</p>
            <p>
              Audits start after {auditStartAfter}{" "}
              {auditStartAfter === 1 ? "entry" : "entries"}.
            </p>
          </div>
        )}
        {teacher && teacherStep === "reopen" && (
          <p>
            Enter a class code and the private key from a class you already
            created.
          </p>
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
        {!teacher && (
          <p>
            Your anonymous seat is assigned when you join. On the report page
            you can share your scores, hint count, errors, decision and feedback
            with the instructor. Each seat keeps its latest submission.
          </p>
        )}
        <button
          disabled={busy}
          onClick={() => run(teacher ? "dashboard" : "join")}
        >
          {teacher ? "Open or refresh dashboard" : "Join and start pre-test"}
        </button>
      </div>
      {busy && (
        <div className="server-waking" role="status">
          <p>Waking the server, about a minute on the first visit…</p>
          <progress />
        </div>
      )}
      <p role="alert">{error}</p>
      {teacher && results && (
        <>
          <button onClick={() => setProjector(!projector)}>
            {projector ? "Exit projector mode" : "Projector mode"}
          </button>
          <label>
            <input
              type="checkbox"
              checked={auto}
              onChange={(e) => setAuto(e.target.checked)}
            />
            Auto-refresh every 15 seconds
          </label>
          <h3>{results.length} reports received</h3>
          <button onClick={() => exportClass(results)}>Export class CSV</button>
          <ClassSummary results={results} totals={totals} />
          <AuditResults
            classroom
            audits={results.flatMap((r) => r.audits || [])}
          />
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
              {!projector &&
                results.map((r) => (
                  <p key={r.seat}>
                    Seat {r.seat} · {r.preScore}/5 → {r.postScore}/5 · Hints
                    used {r.hintsUsed} · {r.crisisChoice} · {r.feedback}
                  </p>
                ))}
            </>
          )}
          <div hidden={projector}>
            <label>
              Answer key for seat
              <input
                type="number"
                min="1"
                max="999"
                value={seat}
                onChange={(e) =>
                  S(Math.min(999, Math.max(1, Number(e.target.value) || 1)))
                }
              />
            </label>
            <h3>
              Seat {seat} · {current.company}
            </h3>
            <p>
              Allow 5 minutes for the pre-test, 30 for entries, 10 for the
              crisis, 7 for collection and post-test, and 8 for discussion. Ask
              which evidence establishes payment and when revenue was earned.
            </p>
            <details>
              <summary>Instructor key and common mistakes</summary>
              {current.events.map((e, i) => (
                <p key={e.id}>
                  {i + 1}.{" "}
                  {e.solution
                    ?.map(
                      (l) => l.side + " " + l.account + " " + money(l.amount),
                    )
                    .join(" · ") || e.choices.find((c) => c.best).text}
                  <br />
                  {e.commonMistake}
                </p>
              ))}
              {current.events[7].choices.map((c) => {
                const s = balances(current.events, current.accounts, c.id).at(
                  -1,
                );
                return (
                  <p key={c.id}>
                    {c.title} · Closing cash {money(s.values.Cash)}, assets{" "}
                    {money(s.assets)}, liabilities {money(s.liabilities)},
                    equity {money(s.equity)}
                  </p>
                );
              })}
            </details>
            <button onClick={() => window.print()}>
              Print student worksheet
            </button>
          </div>
          <article className="worksheet">
            <h2>
              {current.company} · Seat {seat}
            </h2>
            {current.events.map((e, i) => (
              <section key={e.id}>
                {i + 1}. {e.story} {e.prompt}{" "}
                {e.choices?.map((c) => c.title + " — " + c.text).join(" / ")}
                {e.audit && (
                  <p>
                    Audit the advisor. “{e.audit.rationale}”{" "}
                    {e.audit.proposal
                      .map(
                        (l) => l.side + " " + l.account + " " + money(l.amount),
                      )
                      .join(" · ")}
                    . Identify any incorrect line and explain your choice.
                  </p>
                )}
              </section>
            ))}
          </article>
        </>
      )}
    </dialog>
  );
}

function ClassSummary({ results, totals }) {
  if (!results.length) return <p>No submissions yet.</p>;
  const hints = results.map((r) => r.hintsUsed).sort((a, b) => a - b);
  const middle = Math.floor(hints.length / 2);
  const median =
    hints.length % 2 ? hints[middle] : (hints[middle - 1] + hints[middle]) / 2;
  const reviewed = results.filter((r) => r.auditsReviewed > 0);
  const rejected = reviewed.filter((r) => r.auditsRejected > 0).length;
  const common = Object.entries(totals).sort((a, b) => b[1] - a[1])[0];
  const split = results.reduce(
    (a, r) => ({ ...a, [r.crisisChoice]: (a[r.crisisChoice] || 0) + 1 }),
    {},
  );
  return (
    <section aria-label="Class summary" aria-live="polite">
      <p>
        Rejected at least one AI proposal:{" "}
        {reviewed.length
          ? Math.round((rejected / reviewed.length) * 100) + "%"
          : "No audit data"}{" "}
        ({reviewed.length} reports with audit data)
      </p>
      <p>
        Most common error:{" "}
        {common
          ? common[0].replaceAll("_", " ") + " × " + common[1]
          : "None recorded"}{" "}
        · Median hints: {median}
      </p>
      <p>
        Crisis choices:{" "}
        {Object.entries(split)
          .map(
            ([k, v]) =>
              `${k}: ${v} (${Math.round((v / results.length) * 100)}%)`,
          )
          .join(" · ")}
      </p>
    </section>
  );
}
function exportClass(results) {
  const columns = [
    "seat",
    "preScore",
    "postScore",
    "hintsUsed",
    "crisisChoice",
    "auditsReviewed",
    "auditsRejected",
    "auditVerdicts",
    "auditErrorTypes",
    "auditDecisions",
    "auditLinesMarked",
    "auditReasons",
    "learnerConfidences",
    "aiConfidences",
    "auditReasonsCorrect",
    "auditTrustBefore",
    "auditEvidenceIds",
    "auditQuestionsAsked",
    "auditDecisionChangedAfterQuestion",
    "classAvgTimeToDecisionSeconds",
    "classQuestionAskedAccuracy",
    "classNoQuestionAccuracy",
    "classAcceptanceByConfidenceBand",
    "classAcceptanceByErrorType",
    "audits",
    "errors",
    "feedback",
  ];
  const allAudits = results.flatMap((r) => r.audits || []);
  const measured = allAudits.filter((a) => a.auditVersion === 2);
  const accuracy = (rows) =>
    rows.length
      ? Math.round(
          (100 *
            rows.filter(
              (a) => (a.decision === "accepted") === (a.verdict === "correct"),
            ).length) /
            rows.length,
        )
      : "";
  const acceptance = (rows) =>
    rows.length
      ? Math.round(
          (100 * rows.filter((a) => a.decision === "accepted").length) /
            rows.length,
        )
      : null;
  const classAggregates = {
    classAvgTimeToDecisionSeconds: measured.length
      ? Math.round(
          measured.reduce((s, a) => s + a.timeToDecision, 0) / measured.length,
        )
      : "",
    classQuestionAskedAccuracy: accuracy(
      measured.filter((a) => a.questionsAsked.length),
    ),
    classNoQuestionAccuracy: accuracy(
      measured.filter((a) => !a.questionsAsked.length),
    ),
    classAcceptanceByConfidenceBand: JSON.stringify(
      Object.fromEntries(
        [
          [55, 69],
          [70, 84],
          [85, 99],
        ].map(([lo, hi]) => [
          `${lo}-${hi}`,
          acceptance(
            allAudits.filter(
              (a) => a.claimedConfidence >= lo && a.claimedConfidence <= hi,
            ),
          ),
        ]),
      ),
    ),
    classAcceptanceByErrorType: JSON.stringify(
      Object.fromEntries(
        [
          ...new Set(
            allAudits.filter((a) => a.errorType).map((a) => a.errorType),
          ),
        ].map((type) => [
          type,
          acceptance(allAudits.filter((a) => a.errorType === type)),
        ]),
      ),
    ),
  };
  results = results.map((r) => {
    const audits = r.audits || [];
    return {
      ...r,
      ...classAggregates,
      ...Object.fromEntries(
        Object.entries({
          auditVerdicts: "verdict",
          auditErrorTypes: "errorType",
          auditDecisions: "decision",
          auditLinesMarked: "linesMarked",
          auditReasons: "reason",
          learnerConfidences: "learnerConfidence",
          aiConfidences: "claimedConfidence",
          auditReasonsCorrect: "reasonCorrect",
          auditTrustBefore: "trust",
          auditEvidenceIds: "evidenceId",
          auditQuestionsAsked: "questionsAsked",
          auditDecisionChangedAfterQuestion: "decisionChangedAfterQuestion",
        }).map(([column, key]) => [
          column,
          JSON.stringify(audits.map((a) => a[key])),
        ]),
      ),
    };
  });
  // Quote CSV fields and neutralize spreadsheet formula prefixes.
  const cell = (value) =>
    '"' +
    String(value ?? "")
      .replace(/^[=+@\-]/, "'$&")
      .replaceAll('"', '""') +
    '"';
  const csv = [
    columns.join(","),
    ...results.map((r) =>
      columns
        .map((k) =>
          cell(
            k === "audits"
              ? JSON.stringify(
                  (r.audits || []).map(({ timeToDecision, ...audit }) => audit),
                )
              : k === "errors"
                ? JSON.stringify(r.errors)
                : r[k],
          ),
        )
        .join(","),
    ),
  ].join("\r\n");
  const url = URL.createObjectURL(
    new Blob([csv], { type: "text/csv;charset=utf-8" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = "class-summary.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
