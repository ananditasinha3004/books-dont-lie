import { CaseIndex, Evidence } from "./CaseFile";
import { AuditPanel } from "./AuditPanel";
import { auditRecord } from "./lib/audits";
import {
  money,
  blankLine,
  makeSessionId,
  TOTAL_HINTS,
  MiniMark,
} from "./shared";
import { Completion } from "./Report";
import {
  Sandbox,
  JournalBuilder,
  DecisionCard,
  StatementPanel,
  Guide,
  EquationBar,
} from "./Simulation";
import { lesson, hints } from "./lib/language";
import { useEffect, useMemo, useState } from "react";
import { Room } from "./Classroom";
import { Welcome, Assessment } from "./EntryScreens";
import { makeCase, version } from "./lib/cases";

import {
  applyEntry,
  buildStatements,
  diagnoseEntry,
  entriesMatch,
} from "./lib/accounting.js";

const MINI_LESSONS = {
  missing_line:
    "Trace every resource and funding source; compound entries can need more than two lines.",
  extra_line: "Record only changes caused by this event, not future promises.",
  unbalanced:
    "Every debit needs an equal total credit, but balance alone does not prove correctness.",
  wrong_account:
    "Choose accounts from evidence of what changed, especially whether cash actually moved.",
  wrong_side:
    "Assets and expenses increase with debits; liabilities, equity and revenue increase with credits.",
  wrong_amount:
    "Separate the full transaction value from amounts paid now and owed later.",
  duplicate:
    "Combine each account’s change and identify the other affected accounts.",
};
const assessmentScore = (questions, answers) =>
  questions.reduce(
    (score, q) => score + (answers[q.id] === q.correct ? 1 : 0),
    0,
  );

export default function App() {
  function pref(key) {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }
  const lang = "en";
  const [generation, restart] = useState(0);
  const [dark, D] = useState(() => pref("theme") === "dark");
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    try {
      localStorage.setItem("theme", dark ? "dark" : "light");
    } catch {}
  }, [dark]);
  useEffect(() => {
    function key(e) {
      if (!e.altKey || e.ctrlKey || e.metaKey) return;
      const selector = {
        KeyH: ".hint-btn",
        KeyZ: ".undo",
        Enter: ".next-btn,.check-btn,.assessment-submit button",
        KeyA: ".add-row",
        KeyM: ".theme",
      }[e.code];
      if (selector) {
        e.preventDefault();
        const target = document.querySelector(selector);
        if (!target?.closest("[hidden]")) target?.click();
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  return (
    <>
      <nav className="tools">
        <button className="theme" onClick={() => D(!dark)}>
          {dark ? "☀ Light" : "☾ Dark"}
        </button>
        <details>
          <summary>Shortcuts</summary>
          <p>
            Alt + Enter · Check or continue
            <br />
            Alt + H · Hint
            <br />
            Alt + A · Add row
            <br />
            Alt + Z · Undo
            <br />
            Alt + M · Theme
          </p>
        </details>
      </nav>
      <Session
        key={generation}
        lang={lang}
        home={() => restart(generation + 1)}
      />
    </>
  );
}
function Session({ lang, home }) {
  const [saved] = useState(() => {
    try {
      const data = JSON.parse(localStorage.getItem("active-v6"));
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
  const scenario = useMemo(
    () =>
      lesson(
        makeCase(
          config.seed,
          null,
          config.difficulty ||
            (config.support ? "guided" : config.hard ? "hard" : "standard"),
        ),
        lang,
      ),
    [config.seed, config.support, config.hard, config.difficulty],
  );
  const t = (en, hi, h) => (lang === "hi" ? hi : lang === "hinglish" ? h : en);
  const { events, accounts, assessments } = scenario;
  const [room, setRoom] = useState(null),
    [warning, warn] = useState("");
  const [since, startClock] = useState(Date.now);
  const [phase, setPhase] = useState("welcome");
  const [reviewIndex, setReviewIndex] = useState(null);
  const [sandbox, openSandbox] = useState(false),
    [shown, show] = useState(false),
    [previous, remember] = useState(null);
  const [sessionId, setSession] = useState(makeSessionId);
  const [startedAt, setStart] = useState(() => new Date().toISOString());
  const [completedAt, setCompletedAt] = useState(null);
  const [preAnswers, setPreAnswers] = useState({});
  const [postAnswers, setPostAnswers] = useState({});
  const [eventIndex, setEventIndex] = useState(0);
  const [ledger, setLedger] = useState({});
  const [lines, setLines] = useState(() => [blankLine(), blankLine()]);
  const [result, setResult] = useState(null);
  const [hintsRemaining, setHintsRemaining] = useState(TOTAL_HINTS);
  const [eventHintUsed, setEventHintUsed] = useState(false);
  const [hintAttemptStart, setHintAttemptStart] = useState(0);
  const [auditEvidence, setAuditEvidence] = useState(null);
  const [auditState, setAuditState] = useState("pending");
  const [decisionChoice, setDecisionChoice] = useState(null);
  const [attempts, setAttempts] = useState(0);
  const [errors, setErrors] = useState({});
  const [eventLog, setEventLog] = useState([]);
  const [activeTab, setActiveTab] = useState("statements");
  const [notes, setNotes] = useState({});
  const [prediction, predict] = useState({});
  const tutorial = config.mode === "Tutorial";
  const selected = reviewIndex ?? eventIndex;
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
      if (phase === "completion" && !tutorial) {
        localStorage.removeItem("active-v6");
        return;
      }
      localStorage.setItem(
        "active-v6",
        JSON.stringify({
          version,
          notes,
          prediction,
          activeTab,
          reviewIndex,
          completedAt,
          elapsed: Date.now() - since,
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
          hintAttemptStart,
          shown,
          previous,
          auditState,
          auditEvidence,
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
  }, [phase, eventIndex, reviewIndex]);
  function resume() {
    setNotes(saved.notes ?? {});
    predict(saved.prediction ?? {});
    setActiveTab(saved.activeTab ?? "statements");
    setReviewIndex(saved.reviewIndex ?? null);
    setCompletedAt(saved.completedAt ?? null);
    startClock(Date.now() - (saved.elapsed ?? 0));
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
    setHintAttemptStart(saved.hintAttemptStart ?? 0);
    show(saved.shown);
    remember(saved.previous);
    setAuditState(saved.auditState);
    setAuditEvidence(saved.auditEvidence);
    setDecisionChoice(saved.decisionChoice);
    setAttempts(saved.attempts);
    setErrors(saved.errors);
    setEventLog(saved.eventLog);
    setPhase(saved.phase);
  }
  function begin(c) {
    if (!c) return setRoom("student");
    if (
      saved &&
      !confirm(
        saved.phase === "completion"
          ? "Replace the saved report and notes?"
          : "Replace your unfinished attempt?",
      )
    )
      return;
    configure(c);
    setReviewIndex(null);
    setRoom(null);
    setStart(new Date().toISOString());
    setPhase("pretest");
  }
  if (sandbox)
    return <Sandbox accounts={accounts} close={() => openSandbox(false)} />;
  if (room)
    return (
      <Room
        teacher={room === "teacher"}
        onJoin={begin}
        onClose={() => setRoom(null)}
      />
    );

  function goHome() {
    if (warning && !confirm("Saving failed. Leave and lose unsaved changes?"))
      return;
    home();
  }
  if (phase === "welcome")
    return (
      <>
        <Welcome
          lang={lang}
          sandbox={() => openSandbox(true)}
          resume={saved ? resume : null}
          finished={saved?.phase === "completion"}
          onStart={begin}
          onInstructor={() => setRoom("teacher")}
        />
      </>
    );
  if (phase === "pretest")
    return (
      <>
        <button className="page-back" onClick={goHome}>
          ← Back to home
        </button>
        <Assessment
          lang={lang}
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
      </>
    );
  if (phase === "posttest")
    return (
      <>
        <button className="page-back" onClick={() => setPhase("simulation")}>
          ← Back to last event
        </button>
        <Assessment
          lang={lang}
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
      </>
    );
  if (phase === "completion")
    return (
      <>
        <button className="page-back" onClick={() => setPhase("posttest")}>
          ← Back to post-test
        </button>
        <Completion
          {...{ scenario, config, postAnswers }}
          statements={statements}
          notes={notes}
          record={record}
          onReplay={goHome}
          onInstructor={() => setRoom("teacher")}
        />
      </>
    );

  const check = (prediction) => {
    const after = buildStatements(applyEntry(ledger, event.solution), accounts);
    const effects = Object.fromEntries(
      ["assets", "liabilities", "equity"].map((k) => [
        k,
        after[k] > statements[k]
          ? "increase"
          : after[k] < statements[k]
            ? "decrease"
            : "unchanged",
      ]),
    );
    const predictionFeedback = Object.entries(effects)
      .map(
        ([k, v]) =>
          `${k}: ${v}${prediction[k] === v ? " (predicted correctly)" : " (revisit your prediction)"}`,
      )
      .join("; ");
    if (
      lines.length === event.solution.length &&
      entriesMatch(lines, event.solution)
    ) {
      remember(ledger);
      setLedger(applyEntry(ledger, event.solution));
      setResult({
        correct: true,
        message: event.takeaway + " " + predictionFeedback,
      });
      setEventLog((log) => [
        ...log.filter((item) => item.eventId !== event.id),
        {
          eventId: event.id,
          seconds: Math.round((Date.now() - since) / 1000),
          attempts: attempts + 1,
          hintsOpened: eventHintUsed ? 1 : 0,
          shown,
          prediction,
          effects,
          auditEvidence,
          audit: auditRecord(event.audit, auditState, auditEvidence || {}),
          auditDecision: event.audit ? auditState : null,
          auditCorrect: event.audit
            ? (auditState === "accepted") === event.audit.valid &&
              auditRecord(event.audit, auditState, auditEvidence || {})
                .reasonCorrect &&
              auditRecord(event.audit, auditState, auditEvidence || {})
                .linesCorrect
            : null,
        },
      ]);
    } else {
      setAttempts((current) => current + 1);
      const diagnosis =
        lines.length > event.solution.length
          ? {
              code: "extra_line",
              message: "Remove unused rows before posting.",
            }
          : diagnoseEntry(lines, event.solution);
      setErrors((current) => ({
        ...current,
        [diagnosis.code]: (current[diagnosis.code] ?? 0) + 1,
      }));
      setResult({
        correct: false,
        ...diagnosis,
        message:
          diagnosis.message +
          " Mini-lesson: " +
          MINI_LESSONS[diagnosis.code] +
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
    show(false);
    remember(null);
    startClock(Date.now());
    if (eventIndex === events.length - 1) {
      setPhase("posttest");
      return;
    }
    predict({});
    setEventIndex((current) => current + 1);
    setLines([blankLine(), blankLine()]);
    setResult(null);
    setEventHintUsed(false);
    setHintAttemptStart(0);
    setAuditState("pending");
    setAuditEvidence(null);
    setDecisionChoice(null);
    setAttempts(0);
  };
  const decideAudit = (decision, evidence) => {
    setAuditState(decision);
    setAuditEvidence(evidence);
    setLines(
      event.audit.proposal.map((line) => ({
        ...line,
        id: makeSessionId(),
        amount: String(line.amount),
      })),
    );
  };
  const selectDecision = (choice) => {
    if (decisionChoice) return;
    remember(ledger);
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
    setHintAttemptStart(attempts);
    setEventHintUsed(true);
    setHintsRemaining((current) => current - 1);
  };
  const revealSolution = () => {
    if (shown || result?.correct || !event.solution) return;
    const solution = event.solution;
    const after = buildStatements(applyEntry(ledger, solution), accounts);
    remember(ledger);
    setLedger(applyEntry(ledger, solution));
    setLines(
      solution.map((line) => ({
        ...line,
        id: makeSessionId(),
        amount: String(line.amount),
      })),
    );
    show(true);
    setResult({
      correct: true,
      message:
        "Worked solution posted to the books. Review its accounts and amounts before continuing.",
    });
    setEventLog((log) => [
      ...log.filter((item) => item.eventId !== event.id),
      {
        eventId: event.id,
        seconds: Math.round((Date.now() - since) / 1000),
        attempts,
        hintsOpened: eventHintUsed ? 1 : 0,
        shown: true,
        prediction: {},
        effects: Object.fromEntries(
          ["assets", "liabilities", "equity"].map((key) => [
            key,
            after[key] > statements[key]
              ? "increase"
              : after[key] < statements[key]
                ? "decrease"
                : "unchanged",
          ]),
        ),
        auditEvidence,
        audit: auditRecord(event.audit, auditState, auditEvidence || {}),
        auditDecision: event.audit ? auditState : null,
        auditCorrect: event.audit
          ? (auditState === "accepted") === event.audit.valid &&
            auditRecord(event.audit, auditState, auditEvidence || {})
              .reasonCorrect &&
            auditRecord(event.audit, auditState, auditEvidence || {})
              .linesCorrect
          : null,
      },
    ]);
  };
  const before = previous && buildStatements(previous, accounts);
  const complete =
    event.type === "decision" ? Boolean(decisionChoice) : result?.correct;

  return (
    <>
      <div className={tutorial ? "app-shell case-desk" : "app-shell"}>
        <header className="topbar">
          <div className="brand">
            <button
              className="page-back"
              onClick={() =>
                reviewIndex !== null
                  ? setReviewIndex(reviewIndex > 0 ? reviewIndex - 1 : null)
                  : eventIndex > 0
                    ? setReviewIndex(eventIndex - 1)
                    : setPhase("pretest")
              }
            >
              ←{" "}
              {reviewIndex !== null || eventIndex > 0
                ? "Previous event"
                : "Back to pre-test"}
            </button>
            <MiniMark />
            <span>BOOKS DON’T LIE</span>
          </div>
          <div className="progress-wrap">
            <span>
              {scenario.company} · {config.mode}
              {config.mode === "Classroom" &&
                ` · Seat ${config.seat} · Class ${config.code}`}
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
            {config.mode === "Practice" && (
              <button
                onClick={() => {
                  if (
                    confirm("Replace this practice attempt with a new case?")
                  ) {
                    configure({
                      ...config,
                      seed:
                        (config.seed + 1 + Math.floor(Math.random() * 999999)) %
                        1000000,
                    });
                    setSession(makeSessionId());
                    setStart(new Date().toISOString());
                    setPhase("pretest");
                    setLedger({});
                    setHintsRemaining(3);
                    setEventLog([]);
                    setErrors({});
                    setPreAnswers({});
                    setPostAnswers({});
                    predict({});
                    setEventIndex(0);
                    setLines([blankLine(), blankLine()]);
                    setResult(null);
                    setEventHintUsed(false);
                    setHintAttemptStart(0);
                    setAuditState("pending");
                    setAuditEvidence(null);
                    setDecisionChoice(null);
                    setAttempts(0);
                    show(false);
                    remember(null);
                  }
                }}
              >
                New case
              </button>
            )}
            <button className="page-back" onClick={goHome}>
              ⌂ Home · save progress
            </button>
            <div className="hint-balance" role="status">
              <small>HINTS LEFT</small>
              <b>
                {hintsRemaining} / {TOTAL_HINTS}
              </b>
            </div>
          </div>
        </header>
        <EquationBar before={before} statements={statements} />
        <main className="workspace">
          {tutorial && (
            <CaseIndex
              events={events}
              current={eventIndex}
              selected={selected}
              select={setReviewIndex}
              notes={notes}
              complete={complete}
            />
          )}
          <section className="event-panel">
            {tutorial && (
              <>
                <div className="case-caption">
                  Guided tutorial · Step {selected + 1}{" "}
                  <span>{warning || "Autosave on this device"}</span>
                </div>
                <h1>{events[selected].title}</h1>
                <Evidence
                  item={events[selected]}
                  notes={notes}
                  setNotes={setNotes}
                  company={scenario.company}
                />
              </>
            )}
            {reviewIndex !== null && (
              <section
                className="previous-event"
                aria-label="Previous event review"
              >
                <p>
                  {tutorial && <strong>{events[reviewIndex].title} · </strong>}
                  Reviewing event {reviewIndex + 1} of {events.length}. Your
                  current entry and books are saved.
                </p>
                {!tutorial && (
                  <>
                    <h1>{events[reviewIndex].title}</h1>
                    <p>
                      {events[reviewIndex][lang] || events[reviewIndex].story}
                    </p>
                  </>
                )}
                {events[reviewIndex].solution?.map((line, i) => (
                  <p key={i}>
                    {line.side.toUpperCase()} · {line.account} ·{" "}
                    {money(line.amount)}
                  </p>
                ))}
                {events[reviewIndex].choices && (
                  <p>
                    Choice recorded:{" "}
                    {eventLog.find((x) => x.eventId === events[reviewIndex].id)
                      ?.decision || "None"}
                  </p>
                )}
                <button
                  className="primary-btn"
                  onClick={() => setReviewIndex(null)}
                >
                  Return to current event {eventIndex + 1} →
                </button>
              </section>
            )}
            <div hidden={reviewIndex !== null}>
              {!tutorial && (
                <>
                  <div className="event-meta">
                    <span>
                      EVENT {eventIndex + 1} OF {events.length}
                    </span>
                    <span>BUSINESS DAY {event.day}</span>
                    <span>{event.tag.toUpperCase()}</span>
                  </div>
                  <h1>{event.title}</h1>
                  <p className="event-story">
                    <span lang={lang === "hi" ? "hi" : "en"}>
                      {event[lang] || event.story}
                    </span>
                  </p>
                </>
              )}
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
              {!tutorial && event.solution && (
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
                <p>
                  {t(
                    event.prompt,
                    event.solution ? "आज का लेनदेन दर्ज करें।" : "पहला कदम चुनें।",
                    event.solution
                      ? "Aaj ki entry likho."
                      : "Pehla step chuno.",
                  )}
                </p>
              </div>
              {event.type === "decision" ? (
                <DecisionCard
                  event={event}
                  selected={decisionChoice}
                  onSelect={selectDecision}
                  scenario={scenario}
                />
              ) : (
                <>
                  {event.audit && (
                    <AuditPanel
                      key={"audit-" + event.id}
                      event={event}
                      evidence={auditEvidence}
                      audit={event.audit}
                      auditState={auditState}
                      saveDraft={setAuditEvidence}
                      onDecision={decideAudit}
                      ledger={result?.correct && previous ? previous : ledger}
                      accounts={accounts}
                      commitFirst={config.commitFirst}
                      lines={lines}
                    >
                      <JournalBuilder
                        accounts={accounts}
                        lines={lines}
                        setLines={setLines}
                        free
                        draft
                        onCheck={() => {}}
                      />
                    </AuditPanel>
                  )}
                  {(!event.audit || auditState !== "pending") && (
                    <JournalBuilder
                      t={t}
                      difficulty={
                        config.difficulty || (config.hard ? "hard" : "standard")
                      }
                      key={event.id}
                      accounts={accounts}
                      lines={lines}
                      setLines={setLines}
                      prediction={prediction}
                      predict={predict}
                      onCheck={check}
                      disabled={result?.correct}
                    />
                  )}
                  {result && (
                    <div
                      role="status"
                      aria-live="polite"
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
              {!complete &&
                event.solution &&
                (!event.audit || auditState !== "pending") &&
                ((eventHintUsed && attempts > hintAttemptStart) ||
                  (!eventHintUsed && hintsRemaining === 0 && attempts >= 2)) &&
                (config.mode !== "Classroom" || config.reveal) && (
                  <div className="assist">
                    <button onClick={revealSolution}>
                      Show and post the correct entry
                    </button>
                  </div>
                )}
              {shown && event.solution && (
                <div className="assist" role="status">
                  <b>Worked solution posted</b>
                  {event.solution.map((line) => (
                    <p key={line.account}>
                      {line.side} · {line.account} · {money(line.amount)}
                    </p>
                  ))}
                </div>
              )}
              {complete && previous && (
                <button
                  className="undo"
                  onClick={() => {
                    setLedger(previous);
                    remember(null);
                    setEventLog((log) => log.slice(0, -1));
                    setResult(null);
                    show(false);
                    setDecisionChoice(null);
                  }}
                >
                  Undo {event.solution ? "entry" : "decision"}
                </button>
              )}
              <div className="help-row">
                <div className="hint-controls">
                  {!complete && !eventHintUsed && hintsRemaining > 0 ? (
                    <button className="hint-btn" onClick={showHint}>
                      ◎ {t("Use a hint", "संकेत लें", "Hint lo")} · {hintsRemaining}{" "}
                      of {TOTAL_HINTS} remaining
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
                  <p>{t(event.hints[0], ...hints[event.id])}</p>
                </div>
              )}
            </div>
          </section>
          <StatementPanel
            before={before}
            accounts={accounts}
            statements={statements}
            ledger={ledger}
            activeTab={activeTab}
            setActiveTab={setActiveTab}
          />
        </main>
      </div>
    </>
  );
}
