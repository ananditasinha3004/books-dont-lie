import { useEffect, useMemo, useState } from "react";
import { Room, request } from "./Classroom";
import { makeCase, version } from "./lib/cases";
import { learningObjectives } from "./data/scenario.js";
import {
  applyEntry,
  buildStatements,
  diagnoseEntry,
  entriesMatch,
  normalizeLines,
} from "./lib/accounting.js";

const blankLine = () => ({ account: "", side: "debit", amount: "" });
const money = (value) => `₹${Math.abs(value ?? 0).toLocaleString("en-IN")}`;
const TOTAL_HINTS = 3;
const ERROR_LABELS = {
  duplicate: "using the same account twice",
  unbalanced: "debits and credits do not match",
  wrong_account: "choosing an account that did not change",
  wrong_side: "putting the right account on the wrong side",
  wrong_amount: "entering the wrong amount",
  missing_line: "missing an affected account",
  extra_line: "adding an unaffected account",
};

const makeSessionId = () =>
  `PF-${globalThis.crypto?.randomUUID?.().slice(0, 8) ?? Math.random().toString(36).slice(2, 10)}`;
const assessmentScore = (questions, answers) =>
  questions.reduce(
    (score, q) => score + (answers[q.id] === q.correct ? 1 : 0),
    0,
  );

function MiniMark() {
  return (
    <span className="mini-mark" aria-hidden="true">
      <i />
      <i />
      <i />
    </span>
  );
}

function InstructorButton({ onClick }) {
  return (
    <button className="instructor-trigger" onClick={onClick}>
      Instructor mode
    </button>
  );
}

function InstructorMode({ onClose, events }) {
  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <section
        className="instructor-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Instructor mode"
      >
        <div className="instructor-head">
          <div>
            <p className="eyebrow">FACILITATOR VIEW</p>
            <h2>Run the experience with purpose.</h2>
          </div>
          <button onClick={onClose}>×</button>
        </div>
        <div className="instructor-grid">
          <section>
            <h3>Learning objectives</h3>
            <ol>
              {learningObjectives.map((objective) => (
                <li key={objective}>{objective}</li>
              ))}
            </ol>
          </section>
          <section>
            <h3>Suggested 60-minute session</h3>
            <div className="session-plan">
              <p>
                <b>0–5 min</b>
                <span>Individual pre-test</span>
              </p>
              <p>
                <b>5–35 min</b>
                <span>Events 1–7 in pairs</span>
              </p>
              <p>
                <b>35–45 min</b>
                <span>Cash-crisis decision and debate</span>
              </p>
              <p>
                <b>45–52 min</b>
                <span>Final collection and post-test</span>
              </p>
              <p>
                <b>52–60 min</b>
                <span>Class debrief</span>
              </p>
            </div>
          </section>
        </div>
        <section className="answer-key">
          <h3>Answer key and likely misconception</h3>
          {events.map((event, index) => (
            <details key={event.id}>
              <summary>
                Event {index + 1}: {event.title}
              </summary>
              {event.solution ? (
                <p className="key-lines">
                  {event.solution
                    .map(
                      (line) =>
                        `${line.side === "debit" ? "DR" : "CR"} ${line.account} ${money(line.amount)}`,
                    )
                    .join(" · ")}
                </p>
              ) : (
                <p>
                  Best decision:{" "}
                  {event.choices.find((choice) => choice.best)?.title}
                </p>
              )}
              <p>
                <b>Watch for:</b> {event.commonMistake}
              </p>
            </details>
          ))}
        </section>
        <section className="debrief">
          <h3>Debrief questions</h3>
          <ul>
            <li>Which transaction changed profit without changing cash?</li>
            <li>
              Why did the company face a payment shortfall despite reporting
              profit?
            </li>
            <li>
              Why was the AI’s entry convincing, and what evidence disproved it?
            </li>
            <li>When is a balanced journal entry still wrong?</li>
          </ul>
        </section>
      </section>
    </div>
  );
}

function Welcome({ onStart, onInstructor, resume }) {
  return (
    <main className="welcome-shell">
      <nav className="welcome-nav">
        <div className="brand">
          <MiniMark />
          <span>BOOKS DON’T LIE</span>
        </div>
        <InstructorButton onClick={onInstructor} />
      </nav>
      <section className="welcome-grid">
        <div className="welcome-copy">
          <p className="eyebrow">ACCOUNTING LAB · 35 DAYS</p>
          <h1>
            Run the business.
            <br />
            <em>Build the books.</em>
          </h1>
          <p className="welcome-lede">
            Learn accounting as a living system—not a list of rules. Every
            decision changes the company in front of you.
          </p>
          <div className="starting-hints">
            <small>SHARED ACROSS THE CASE</small>
            <strong>{TOTAL_HINTS} hints</strong>
            <span>
              Use them carefully across all 9 events. Once used, a hint does not
              return.
            </span>
          </div>
          <button
            className="primary-btn start-btn"
            onClick={() => onStart({ mode: "Tutorial", seed: 0 })}
          >
            Guided tutorial <span>→</span>
          </button>
          <div className="modes">
            <button
              onClick={() =>
                onStart({
                  mode: "Practice",
                  seed: Math.floor(Math.random() * 1000000),
                })
              }
            >
              New practice case
            </button>
            <button onClick={() => onStart(null)}>Join class</button>
            {resume && <button onClick={resume}>Resume saved attempt</button>}
          </div>
          <div className="session-meta">
            <span>
              <b>9</b> business events
            </span>
            <span>
              <b>35–45</b> minutes
            </span>
            <span>
              <b>{TOTAL_HINTS}</b> shared hints
            </span>
          </div>
        </div>
        <aside className="welcome-card">
          <div className="card-topline">
            <span>YOUR MISSION</span>
            <span>01 / 03</span>
          </div>
          <h2>Can a profitable company still run out of cash?</h2>
          <p>
            You are the founder and bookkeeper. Record what happens, watch the
            statements respond, and question an AI advisor that sounds more
            certain than it should.
          </p>
          <div className="lesson-stack">
            <div>
              <span>01</span>
              <p>
                <b>Build the books</b>
                <small>Record one event at a time.</small>
              </p>
            </div>
            <div>
              <span>02</span>
              <p>
                <b>Audit the AI</b>
                <small>Test confidence against evidence.</small>
              </p>
            </div>
            <div>
              <span>03</span>
              <p>
                <b>Manage the crisis</b>
                <small>Turn statements into a decision.</small>
              </p>
            </div>
          </div>
        </aside>
      </section>
      <footer className="welcome-footer">
        AN EXPERIMENT IN ACCOUNTING &amp; AI LITERACY <span>•</span> MADE FOR
        FIRST-TIME LEARNERS
      </footer>
    </main>
  );
}

function Assessment({ kind, onSubmit, assessments, answers, setAnswers }) {
  const questions = assessments[kind];

  const complete = questions.every((q) => Number.isInteger(answers[q.id]));
  return (
    <main className="assessment-shell">
      <section className="assessment-card">
        <p className="eyebrow">
          {kind === "pre" ? "BEFORE YOU BEGIN" : "AFTER THE SIMULATION"}
        </p>
        <h1>
          {kind === "pre"
            ? "What do you already notice?"
            : "What changed in your thinking?"}
        </h1>
        <p className="assessment-intro">
          Five questions. Your answers help track your progress. Choose the best
          answer without using outside help.
        </p>
        <div className="question-list">
          {questions.map((question, qIndex) => (
            <fieldset key={question.id}>
              <legend>
                <span>{qIndex + 1}</span>
                {question.prompt}
              </legend>
              {question.options.map((option, oIndex) => (
                <label
                  key={option}
                  className={answers[question.id] === oIndex ? "selected" : ""}
                >
                  <input
                    type="radio"
                    name={question.id}
                    checked={answers[question.id] === oIndex}
                    onChange={() =>
                      setAnswers({ ...answers, [question.id]: oIndex })
                    }
                  />
                  {option}
                </label>
              ))}
            </fieldset>
          ))}
        </div>
        <div className="assessment-submit">
          <span>
            {Object.keys(answers).length} of {questions.length} answered
          </span>
          <button
            className="primary-btn"
            disabled={!complete}
            onClick={() => onSubmit(answers)}
          >
            {kind === "pre" ? "Start the simulation" : "See my learning report"}{" "}
            →
          </button>
        </div>
      </section>
    </main>
  );
}

function EquationBar({ statements }) {
  return (
    <section className={`equation-bar ${statements.balanced ? "" : "broken"}`}>
      <div className="equation-label">
        <span className="pulse" /> LIVE EQUATION
      </div>
      <div className="equation-values">
        <div>
          <small>ASSETS</small>
          <strong>{money(statements.assets)}</strong>
        </div>
        <b>=</b>
        <div>
          <small>LIABILITIES</small>
          <strong>{money(statements.liabilities)}</strong>
        </div>
        <b>+</b>
        <div>
          <small>EQUITY + PROFIT</small>
          <strong>{money(statements.equity)}</strong>
        </div>
      </div>
      <span className="balance-status">
        {statements.balanced ? "BALANCED" : "CHECK BOOKS"}
      </span>
    </section>
  );
}

function JournalBuilder({ accounts, lines, setLines, onCheck, disabled }) {
  const update = (index, field, value) =>
    setLines(
      lines.map((line, i) =>
        i === index ? { ...line, [field]: value } : line,
      ),
    );
  const debitTotal = normalizeLines(lines)
    .filter((l) => l.side === "debit")
    .reduce((s, l) => s + l.amount, 0);
  const creditTotal = normalizeLines(lines)
    .filter((l) => l.side === "credit")
    .reduce((s, l) => s + l.amount, 0);
  return (
    <div className="journal-builder">
      <div className="journal-head">
        <span>ACCOUNT AFFECTED</span>
        <span>SIDE</span>
        <span>AMOUNT (₹)</span>
        <span />
      </div>
      {lines.map((line, index) => (
        <div className="journal-row" key={index}>
          <select
            aria-label={`Account row ${index + 1}`}
            value={line.account}
            disabled={disabled}
            onChange={(e) => update(index, "account", e.target.value)}
          >
            <option value="">Choose an account…</option>
            {accounts.map((account) => (
              <option key={account.name} value={account.name}>
                {account.name} ({account.plain})
              </option>
            ))}
          </select>
          <div className="side-toggle">
            <button
              className={line.side === "debit" ? "active" : ""}
              disabled={disabled}
              onClick={() => update(index, "side", "debit")}
            >
              DR
            </button>
            <button
              className={line.side === "credit" ? "active" : ""}
              disabled={disabled}
              onClick={() => update(index, "side", "credit")}
            >
              CR
            </button>
          </div>
          <input
            aria-label={`Amount row ${index + 1}`}
            type="number"
            min="0"
            placeholder="0"
            value={line.amount}
            disabled={disabled}
            onChange={(e) => update(index, "amount", e.target.value)}
          />
          <button
            className="remove-row"
            aria-label="Remove row"
            disabled={disabled || lines.length <= 2}
            onClick={() => setLines(lines.filter((_, i) => i !== index))}
          >
            ×
          </button>
        </div>
      ))}
      <div className="journal-actions">
        <button
          className="add-row"
          disabled={disabled || lines.length >= 4}
          onClick={() => setLines([...lines, blankLine()])}
        >
          ＋ Add another affected account
        </button>
        <div
          className={`entry-totals ${debitTotal === creditTotal && debitTotal > 0 ? "even" : ""}`}
        >
          <span>DR {money(debitTotal)}</span>
          <span>CR {money(creditTotal)}</span>
        </div>
        <button className="check-btn" disabled={disabled} onClick={onCheck}>
          Check entry <span>↵</span>
        </button>
      </div>
    </div>
  );
}

function AuditCard({ audit, auditState, onDecision }) {
  return (
    <div className="audit-card">
      <div className="audit-heading">
        <span className="ai-avatar">AI</span>
        <div>
          <b>CASE ADVISOR</b>
          <small>SCRIPTED AI EXAMPLE · REVIEW REQUIRED</small>
        </div>
      </div>
      <blockquote>“{audit.rationale}”</blockquote>
      <div className="proposal-lines">
        {audit.proposal.map((line) => (
          <div key={line.account}>
            <span>{line.side === "debit" ? "DR" : "CR"}</span>
            <b>{line.account}</b>
            <strong>{money(line.amount)}</strong>
          </div>
        ))}
      </div>
      {auditState === "pending" ? (
        <div className="audit-actions">
          <button className="accept" onClick={() => onDecision("accepted")}>
            Accept &amp; verify
          </button>
          <button className="reject" onClick={() => onDecision("rejected")}>
            Reject &amp; repair
          </button>
        </div>
      ) : (
        <div className={`audit-verdict ${auditState}`}>
          <b>
            {(auditState === "accepted") === audit.valid
              ? "Good judgement."
              : "Check the evidence again."}
          </b>
          <span>
            {audit.valid
              ? "The proposal matches the event. Verify and post it below."
              : "The proposal contains an error. Repair it before posting."}
          </span>
        </div>
      )}
    </div>
  );
}

function DecisionCard({ event, selected, onSelect }) {
  const choice = event.choices.find((item) => item.id === selected);
  return (
    <div className="decision-wrap">
      <div className="obligation-strip">
        {event.obligations.map((item) => (
          <div key={item.label}>
            <small>{item.label}</small>
            <strong>{money(item.amount)}</strong>
          </div>
        ))}
      </div>
      <div className="decision-choices">
        {event.choices.map((item) => (
          <button
            key={item.id}
            disabled={Boolean(selected)}
            className={selected === item.id ? "selected" : ""}
            onClick={() => onSelect(item)}
          >
            <b>{item.title}</b>
            <span>{item.text}</span>
          </button>
        ))}
      </div>
      {choice && (
        <div className={`decision-feedback ${choice.best ? "best" : ""}`}>
          <b>{choice.best ? "Strongest response" : "A partial response"}</b>
          <span>{choice.feedback}</span>
        </div>
      )}
    </div>
  );
}

function displayAccountValue(account, value) {
  return account.contra && value ? `(${money(value)})` : money(value);
}
function StatementPanel({
  accounts,
  statements,
  ledger,
  activeTab,
  setActiveTab,
}) {
  const nonZeroAccounts = accounts.filter((account) => ledger[account.name]);
  return (
    <aside className="books-panel">
      <div className="panel-title">
        <div>
          <span>LIVE BOOKS</span>
          <small>Updates after a correct entry</small>
        </div>
        <span className="live-dot">LIVE</span>
      </div>
      <div className="book-tabs">
        <button
          className={activeTab === "statements" ? "active" : ""}
          onClick={() => setActiveTab("statements")}
        >
          Statements
        </button>
        <button
          className={activeTab === "ledger" ? "active" : ""}
          onClick={() => setActiveTab("ledger")}
        >
          Ledger
        </button>
      </div>
      {activeTab === "statements" ? (
        <div className="statement-view">
          <section>
            <h3>
              Balance sheet <span>NOW</span>
            </h3>
            <p className="statement-group-label">WHAT THE BUSINESS HAS</p>
            {accounts
              .filter((a) => a.type === "asset")
              .map((a) => (
                <div className="statement-line" key={a.name}>
                  <span>{a.name}</span>
                  <b>{displayAccountValue(a, statements.values[a.name])}</b>
                </div>
              ))}
            <div className="statement-total">
              <span>Total assets</span>
              <strong>{money(statements.assets)}</strong>
            </div>
            <p className="statement-group-label">WHO FUNDED IT</p>
            {accounts
              .filter((a) => ["liability", "equity"].includes(a.type))
              .map((a) => (
                <div className="statement-line" key={a.name}>
                  <span>{a.name}</span>
                  <b>{money(statements.values[a.name])}</b>
                </div>
              ))}
            {statements.profit !== 0 && (
              <div className="statement-line">
                <span>Current profit</span>
                <b>{money(statements.profit)}</b>
              </div>
            )}
            <div className="statement-total">
              <span>Liabilities + equity</span>
              <strong>
                {money(statements.liabilities + statements.equity)}
              </strong>
            </div>
          </section>
          <section>
            <h3>
              Income statement <span>TO DATE</span>
            </h3>
            <div className="statement-line">
              <span>Revenue</span>
              <b>{money(statements.revenue)}</b>
            </div>
            <div className="statement-line">
              <span>Expenses</span>
              <b>({money(statements.expenses)})</b>
            </div>
            <div
              className={`profit-total ${statements.profit < 0 ? "loss" : ""}`}
            >
              <span>PROFIT</span>
              <strong>
                {statements.profit < 0 ? "−" : ""}
                {money(statements.profit)}
              </strong>
            </div>
          </section>
        </div>
      ) : (
        <div className="ledger-view">
          {nonZeroAccounts.length === 0 && (
            <p className="empty-ledger">
              Post your first entry to open the ledger.
            </p>
          )}
          {nonZeroAccounts.map((account) => {
            const posted = ledger[account.name] ?? { debit: 0, credit: 0 };
            return (
              <div
                className="t-account"
                key={account.name}
                title={account.plain}
              >
                <b>
                  {account.name}
                  <small>{account.plain}</small>
                </b>
                <div>
                  <span>
                    DR
                    <br />
                    <strong>{money(posted.debit)}</strong>
                  </span>
                  <span>
                    CR
                    <br />
                    <strong>{money(posted.credit)}</strong>
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
      <div className="cash-profit">
        <div>
          <small>CASH AVAILABLE</small>
          <strong>{money(statements.values.Cash)}</strong>
        </div>
        <div>
          <small>PROFIT TO DATE</small>
          <strong>
            {statements.profit < 0 ? "−" : ""}
            {money(statements.profit)}
          </strong>
        </div>
      </div>
    </aside>
  );
}

function downloadReport(record, format) {
  let body;
  let type;
  let extension;
  if (format === "json") {
    body = JSON.stringify(record, null, 2);
    type = "application/json";
    extension = "json";
  } else {
    const flat = {
      session_id: record.sessionId,
      started_at: record.startedAt,
      completed_at: record.completedAt,
      case_seed: record.config.seed,
      class_code: record.config.code,
      seat: record.config.seat,
      pre_score: record.preScore,
      post_score: record.postScore,
      learning_gain: record.learningGain,
      total_errors: Object.values(record.errors).reduce((a, b) => a + b, 0),
      hints_opened: record.events.reduce(
        (sum, event) => sum + (event.hintsOpened ?? 0),
        0,
      ),
      crisis_choice: record.crisisChoice,
    };
    body = `${Object.keys(flat).join(",")}\n${Object.values(flat)
      .map((value) => `"${String(value ?? "").replaceAll('"', '""')}"`)
      .join(",")}\n`;
    type = "text/csv";
    extension = "csv";
  }
  const url = URL.createObjectURL(new Blob([body], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `${record.sessionId}.${extension}`;
  link.click();
  URL.revokeObjectURL(url);
}

function Completion({
  scenario,
  config,
  postAnswers,
  statements,
  record,
  onReplay,
  onInstructor,
}) {
  const rankedErrors = Object.entries(record.errors).sort(
    (a, b) => b[1] - a[1],
  );
  const mostCommon = rankedErrors[0];
  return (
    <main className="completion">
      <div className="completion-card wide">
        <div className="completion-top">
          <p className="eyebrow">LEARNING REPORT</p>
          {config.mode === "Tutorial" && (
            <InstructorButton onClick={onInstructor} />
          )}
        </div>
        <h1>
          You made the invisible <em>visible.</em>
        </h1>
        <p>Download your report before leaving. Sharing is optional.</p>
        <div className="completion-metrics">
          <div>
            <small>PRE-TEST</small>
            <strong>{record.preScore}/5</strong>
          </div>
          <div>
            <small>POST-TEST</small>
            <strong>{record.postScore}/5</strong>
          </div>
          <div>
            <small>LEARNING GAIN</small>
            <strong>
              {record.learningGain >= 0 ? "+" : ""}
              {record.learningGain}
            </strong>
          </div>
        </div>
        <div className="final-insight">
          <b>The books’ final lesson</b>
          <span>
            {scenario.company} reported {money(statements.profit)} profit but
            had a payment shortfall because revenue had not yet become cash.
          </span>
        </div>
        <div className="mistake-summary">
          <b>YOUR ERROR PATTERN</b>
          {mostCommon ? (
            <span>
              A leading error was <strong>{ERROR_LABELS[mostCommon[0]]}</strong>{" "}
              ({mostCommon[1]} {mostCommon[1] === 1 ? "time" : "times"}).
            </span>
          ) : (
            <span>
              You completed the entries without a recorded error pattern.
            </span>
          )}
        </div>
        <Review {...{ scenario, config, postAnswers, record }} />
        <div className="report-actions">
          <button onClick={() => downloadReport(record, "csv")}>
            Export summary CSV
          </button>
          <button onClick={() => downloadReport(record, "json")}>
            Export detailed JSON
          </button>
          <button className="primary-btn" onClick={onReplay}>
            Return home ↻
          </button>
        </div>
        <small className="privacy-note">
          Session {record.sessionId} · No name, email address, or personal
          identifier is collected.
        </small>
      </div>
    </main>
  );
}

export default function App() {
  const [saved] = useState(() => {
    try {
      const data = JSON.parse(localStorage.getItem("active-v2"));
      return data?.version === version &&
        data.config &&
        data.ledger &&
        Array.isArray(data.eventLog) &&
        data.eventIndex >= 0 &&
        data.eventIndex < 9
        ? data
        : null;
    } catch {
      return null;
    }
  });
  const [config, configure] = useState({ mode: "Tutorial", seed: 0 });
  const scenario = useMemo(() => makeCase(config.seed), [config.seed]);
  const { events, accounts, assessments } = scenario;
  const [room, setRoom] = useState(null),
    [warning, warn] = useState("");
  const [since, startClock] = useState(Date.now);
  const [phase, setPhase] = useState("welcome");
  const [showInstructor, setShowInstructor] = useState(false);
  const [sessionId, setSession] = useState(makeSessionId);
  const [startedAt, setStart] = useState(() => new Date().toISOString());
  const [completedAt, setCompletedAt] = useState(null);
  const [preAnswers, setPreAnswers] = useState({});
  const [postAnswers, setPostAnswers] = useState({});
  const [eventIndex, setEventIndex] = useState(0);
  const [ledger, setLedger] = useState({});
  const [lines, setLines] = useState([blankLine(), blankLine()]);
  const [result, setResult] = useState(null);
  const [hintsRemaining, setHintsRemaining] = useState(TOTAL_HINTS);
  const [eventHintUsed, setEventHintUsed] = useState(false);
  const [auditState, setAuditState] = useState("pending");
  const [decisionChoice, setDecisionChoice] = useState(null);
  const [attempts, setAttempts] = useState(0);
  const [errors, setErrors] = useState({});
  const [eventLog, setEventLog] = useState([]);
  const [activeTab, setActiveTab] = useState("statements");
  const event = events[eventIndex];
  const statements = useMemo(
    () => buildStatements(ledger, accounts),
    [ledger, accounts],
  );
  const record = useMemo(
    () => ({
      config,
      version,
      sessionId,
      startedAt,
      completedAt,
      preScore: assessmentScore(assessments.pre, preAnswers),
      postScore: assessmentScore(assessments.post, postAnswers),
      learningGain:
        assessmentScore(assessments.post, postAnswers) -
        assessmentScore(assessments.pre, preAnswers),
      hintsUsed: TOTAL_HINTS - hintsRemaining,
      errors,
      events: eventLog,
      crisisChoice:
        eventLog.find((item) => item.eventId === "cash-crisis")?.decision ??
        null,
    }),
    [
      sessionId,
      startedAt,
      completedAt,
      preAnswers,
      postAnswers,
      hintsRemaining,
      errors,
      eventLog,
    ],
  );

  useEffect(() => {
    if (phase === "welcome") return;
    try {
      if (phase === "completion") {
        localStorage.removeItem("active-v2");
        return;
      }
      localStorage.setItem(
        "active-v2",
        JSON.stringify({
          version,
          config,
          phase,
          sessionId,
          startedAt,
          preAnswers,
          postAnswers,
          eventIndex,
          ledger,
          lines,
          result,
          hintsRemaining,
          eventHintUsed,
          auditState,
          decisionChoice,
          attempts,
          errors,
          eventLog,
        }),
      );
    } catch {
      warn("Local saving unavailable. Keep this tab open.");
    }
  });
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [phase, eventIndex]);
  function resume() {
    configure(saved.config);
    setSession(saved.sessionId);
    setStart(saved.startedAt);
    setPreAnswers(saved.preAnswers);
    setPostAnswers(saved.postAnswers);
    setEventIndex(saved.eventIndex);
    setLedger(saved.ledger);
    setLines(saved.lines);
    setResult(saved.result);
    setHintsRemaining(saved.hintsRemaining);
    setEventHintUsed(saved.eventHintUsed);
    setAuditState(saved.auditState);
    setDecisionChoice(saved.decisionChoice);
    setAttempts(saved.attempts);
    setErrors(saved.errors);
    setEventLog(saved.eventLog);
    setPhase(saved.phase);
  }
  function begin(c) {
    if (!c) return setRoom("student");
    if (saved && !confirm("Replace your unfinished attempt?")) return;
    configure(c);
    setRoom(null);
    setStart(new Date().toISOString());
    setPhase("pretest");
  }
  if (room)
    return (
      <Room
        teacher={room === "teacher"}
        onJoin={begin}
        onClose={() => setRoom(null)}
      />
    );

  const modal = showInstructor && (
    <InstructorMode events={events} onClose={() => setShowInstructor(false)} />
  );
  if (phase === "welcome")
    return (
      <>
        <Welcome
          resume={saved ? resume : null}
          onStart={begin}
          onInstructor={() => setRoom("teacher")}
        />
        {modal}
      </>
    );
  if (phase === "pretest")
    return (
      <>
        <Assessment
          assessments={assessments}
          answers={preAnswers}
          setAnswers={setPreAnswers}
          kind="pre"
          onSubmit={(answers) => {
            startClock(Date.now());
            setPreAnswers(answers);
            setPhase("simulation");
          }}
        />
        {modal}
      </>
    );
  if (phase === "posttest")
    return (
      <>
        <Assessment
          assessments={assessments}
          answers={postAnswers}
          setAnswers={setPostAnswers}
          kind="post"
          onSubmit={(answers) => {
            setPostAnswers(answers);
            setCompletedAt(new Date().toISOString());
            setPhase("completion");
          }}
        />
        {modal}
      </>
    );
  if (phase === "completion")
    return (
      <>
        <Completion
          {...{ scenario, config, postAnswers }}
          statements={statements}
          record={record}
          onReplay={() => window.location.reload()}
          onInstructor={() => setShowInstructor(true)}
        />
        {modal}
      </>
    );

  const check = () => {
    if (entriesMatch(lines, event.solution)) {
      setLedger(applyEntry(ledger, event.solution));
      setResult({ correct: true, message: event.takeaway });
      setEventLog((log) => [
        ...log.filter((item) => item.eventId !== event.id),
        {
          eventId: event.id,
          seconds: Math.round((Date.now() - since) / 1000),
          attempts: attempts + 1,
          hintsOpened: eventHintUsed ? 1 : 0,
          auditDecision: event.audit ? auditState : null,
          auditCorrect: event.audit
            ? (auditState === "accepted") === event.audit.valid
            : null,
        },
      ]);
    } else {
      setAttempts((current) => current + 1);
      const diagnosis = diagnoseEntry(lines, event.solution);
      setErrors((current) => ({
        ...current,
        [diagnosis.code]: (current[diagnosis.code] ?? 0) + 1,
      }));
      setResult({
        correct: false,
        ...diagnosis,
        message:
          diagnosis.message +
          " " +
          lines.filter((l) =>
            event.solution.some(
              (x) =>
                x.account === l.account &&
                x.side === l.side &&
                x.amount === Number(l.amount),
            ),
          ).length +
          " of " +
          event.solution.length +
          " rows match." +
          (attempts >= 1 ? " " + event.commonMistake : ""),
      });
    }
  };
  const next = () => {
    startClock(Date.now());
    if (eventIndex === events.length - 1) {
      setPhase("posttest");
      return;
    }
    setEventIndex((current) => current + 1);
    setLines([blankLine(), blankLine()]);
    setResult(null);
    setEventHintUsed(false);
    setAuditState("pending");
    setDecisionChoice(null);
    setAttempts(0);
  };
  const decideAudit = (decision) => {
    setAuditState(decision);
    setLines(
      event.audit.proposal.map((line) => ({
        ...line,
        amount: String(line.amount),
      })),
    );
  };
  const selectDecision = (choice) => {
    if (decisionChoice) return;
    if (choice.payment) setLedger(applyEntry(ledger, choice.payment));
    setDecisionChoice(choice.id);
    setEventLog((log) => [
      ...log,
      {
        eventId: event.id,
        seconds: Math.round((Date.now() - since) / 1000),
        decision: choice.id,
        hintsOpened: eventHintUsed ? 1 : 0,
      },
    ]);
  };
  const showHint = () => {
    if (eventHintUsed || hintsRemaining <= 0) return;
    setEventHintUsed(true);
    setHintsRemaining((current) => current - 1);
  };
  const complete =
    event.type === "decision" ? Boolean(decisionChoice) : result?.correct;

  return (
    <>
      <div className="app-shell">
        <header className="topbar">
          <div className="brand">
            <MiniMark />
            <span>BOOKS DON’T LIE</span>
          </div>
          <div className="progress-wrap">
            <span>
              {scenario.company} · {config.mode}
            </span>
            <div className="progress-track">
              <i
                style={{
                  width: `${((eventIndex + (complete ? 1 : 0)) / events.length) * 100}%`,
                }}
              />
            </div>
            <b>
              EVENT {eventIndex + 1} / {events.length}
            </b>
          </div>
          <div className="top-actions">
            {config.mode === "Tutorial" && (
              <InstructorButton onClick={() => setShowInstructor(true)} />
            )}
            <div className="hint-balance" role="status">
              <small>HINTS LEFT</small>
              <b>
                {hintsRemaining} / {TOTAL_HINTS}
              </b>
            </div>
          </div>
        </header>
        <EquationBar statements={statements} />
        <main className="workspace">
          <section className="event-panel">
            <div className="event-meta">
              <span>
                EVENT {eventIndex + 1} OF {events.length}
              </span>
              <span>BUSINESS DAY {event.day}</span>
              <span>{event.tag.toUpperCase()}</span>
            </div>
            <h1>{event.title}</h1>
            <p className="event-story">{event.story}</p>
            {warning && <p role="alert">{warning}</p>}
            <Guide
              key={event.id}
              {...{
                scenario,
                ledger,
                eventIndex,
                eventLog,
                statements,
                config,
              }}
            />
            {event.solution && (
              <div className="single-event-note">
                <b>One event at a time.</b>
                <span>
                  Record only what happened on this card. Each row below is an
                  affected account—not another business event.
                </span>
              </div>
            )}
            <div className="task-label">
              <span>YOUR TASK</span>
              <p>{event.prompt}</p>
            </div>
            {event.type === "decision" ? (
              <DecisionCard
                event={event}
                selected={decisionChoice}
                onSelect={selectDecision}
              />
            ) : (
              <>
                {event.audit && (
                  <AuditCard
                    audit={event.audit}
                    auditState={auditState}
                    onDecision={decideAudit}
                  />
                )}
                {(!event.audit || auditState !== "pending") && (
                  <JournalBuilder
                    accounts={accounts}
                    lines={lines}
                    setLines={setLines}
                    onCheck={check}
                    disabled={result?.correct}
                  />
                )}
                {result && (
                  <div
                    role="status"
                    className={`feedback ${result.correct ? "correct" : "incorrect"}`}
                  >
                    <span>{result.correct ? "✓" : "!"}</span>
                    <div>
                      <b>
                        {result.correct ? "Books updated." : "Not quite yet."}
                      </b>
                      <p>{result.message}</p>
                    </div>
                  </div>
                )}
              </>
            )}
            <div className="help-row">
              <div className="hint-controls">
                {!complete && !eventHintUsed && hintsRemaining > 0 ? (
                  <button className="hint-btn" onClick={showHint}>
                    ◎ Use a hint · {hintsRemaining} of {TOTAL_HINTS} remaining
                  </button>
                ) : !complete && hintsRemaining === 0 ? (
                  <span className="no-hints">No hints remaining</span>
                ) : (
                  <span />
                )}
              </div>
              {complete && (
                <button className="primary-btn next-btn" onClick={next}>
                  {eventIndex === events.length - 1
                    ? "Continue to post-test"
                    : `Continue to Event ${eventIndex + 2}`}{" "}
                  →
                </button>
              )}
            </div>
            {eventHintUsed && !complete && (
              <div role="note" className="hint-box">
                <b>HINT USED · {hintsRemaining} LEFT</b>
                <p>{event.hints[0]}</p>
              </div>
            )}
          </section>
          <StatementPanel
            accounts={accounts}
            statements={statements}
            ledger={ledger}
            activeTab={activeTab}
            setActiveTab={setActiveTab}
          />
        </main>
      </div>
      {modal}
    </>
  );
}
function Guide({ scenario, ledger, eventIndex, eventLog, statements, config }) {
  const v = statements.values;
  const capital = v["Owner Capital"];
  const purchase = ledger[scenario.accounts[3].name]
    ? v[scenario.accounts[3].name] - scenario.events[1].solution[2].amount
    : 0;
  const borrowed = ledger["Bank Loan"]?.credit || 0;
  const repaid = borrowed - v["Bank Loan"];
  const operating = v.Cash - capital + purchase + repaid;
  const current =
    v.Cash +
    v.Inventory +
    v["Accounts Receivable"] -
    v["Accounts Payable"] -
    v["Bank Loan"];
  const signed = (n) => (n < 0 ? "−" : "") + money(n);
  return (
    <div className="guide">
      <details open={config.support || eventIndex === 0}>
        <summary>How do debits and credits work?</summary>
        <p>
          Debit (DR) is the left column. Credit (CR) is the right. Each row
          describes one change. Both columns must add up to the same amount.
        </p>
        <p>
          Use DR to increase assets or expenses. Use CR to increase debts, owner
          capital or revenue. Reverse the side for a decrease. Accumulated
          depreciation increases with CR because it reduces equipment value.
        </p>
        <p>
          Days skip ahead between transactions. A sale can need two entries on
          the same day.
        </p>
      </details>
      <details>
        <summary>Cash flow and working capital</summary>
        <p>
          Operating cash {signed(operating)} · Equipment paid in cash{" "}
          {signed(-purchase)} · Owner funding less principal repaid{" "}
          {signed(capital - repaid)} · Closing cash {money(v.Cash)}
        </p>
        <p>
          The bank pays its share directly to the equipment seller. This part
          never enters your cash account.
        </p>
        <p>
          Working capital {signed(current)} = cash + inventory + customer
          balances − supplier and bank debts. Assume the full loan falls due
          within a year.
        </p>
      </details>
      {eventLog.length > 0 && (
        <details>
          <summary>Review recorded events ({eventLog.length})</summary>
          {eventLog.map((item) => {
            const e = scenario.events.find((x) => x.id === item.eventId);
            return (
              <p key={e.id}>
                <b>{e.title}</b> ·{" "}
                {e.solution
                  ?.map((l) => l.side + " " + l.account + " " + money(l.amount))
                  .join(" / ") ||
                  e.choices.find((c) => c.id === item.decision).feedback}
              </p>
            );
          })}
        </details>
      )}
    </div>
  );
}
function Review({ scenario, record, config, postAnswers }) {
  const [feedback, F] = useState(""),
    [status, S] = useState("");
  const explanations = [
    "A loan increases what the business owes. The full equipment price becomes an asset.",
    "The customer owes you money until payment arrives.",
    "Collection exchanges one asset for another. Revenue was earned earlier.",
    "Materials leave inventory when used for a sale. Their cost becomes an expense.",
    "A customer promise cannot pay tomorrow’s bills until cash arrives.",
  ];
  return (
    <section className="guide">
      <p>
        Case {config.seed} · {record.hintsUsed} of {TOTAL_HINTS} hints used
      </p>
      <details>
        <summary>Review your post-test</summary>
        {scenario.assessments.post.map((q, i) => (
          <p key={q.id}>
            <b>
              {q.concept} ·{" "}
              {postAnswers[q.id] === q.correct ? "Correct" : "Review"}
            </b>
            <br />
            {q.prompt}
            <br />
            Your answer was “{q.options[postAnswers[q.id]]}”. Correct answer —{" "}
            {q.options[q.correct]}. {explanations[i]}
          </p>
        ))}
      </details>
      <details>
        <summary>Pricing exercise · How many orders cover costs?</summary>
        <p>
          Assume the same price and material cost per order. Fixed costs include
          rent and depreciation. How many orders break even if you reduce your
          price by 20%?
        </p>
        <details>
          <summary>Check the calculation</summary>
          {[1, 0.8].map((rate) => {
            const e = scenario.events,
              price = e[3].solution[0].amount * rate,
              margin = price - e[4].solution[0].amount,
              fixed = e[5].solution[0].amount + e[6].solution[0].amount;
            return (
              <p key={rate}>
                Price {money(price)} less materials gives {money(margin)} per
                order. Divide {money(fixed)} by that contribution and round up
                to {Math.ceil(fixed / margin)} orders.
              </p>
            );
          })}
        </details>
      </details>
      {config.code && (
        <>
          <label>
            What needs more explanation?{" "}
            <select value={feedback} onChange={(e) => F(e.target.value)}>
              <option value="">Skip feedback</option>
              {[
                "Debits and credits",
                "Customer payments",
                "Material costs",
                "Depreciation",
                "Cash crisis",
                "AI advice",
                "Everything was clear",
              ].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <button
            onClick={async () => {
              try {
                await request({
                  action: "submit",
                  code: config.code,
                  seat: config.seat,
                  record: { ...record, feedback },
                });
                S("Shared with your instructor.");
              } catch {
                S("Unable to share. Export your report below.");
              }
            }}
          >
            Share summary with instructor
          </button>
          <p role="status">{status}</p>
        </>
      )}
    </section>
  );
}
