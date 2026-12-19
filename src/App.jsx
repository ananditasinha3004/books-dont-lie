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
import { useEffect, useMemo, useRef, useState } from "react";
import { Room } from "./Classroom";
import { Welcome, Assessment } from "./EntryScreens";
import { makeCase, version } from "./lib/cases";

import {
  applyEntry,
  buildStatements,
  diagnoseEntry,
  entriesMatch,
  journalIssue,
} from "./lib/accounting.js";

const MINI_LESSONS = {
  invalid_amount: "Use a positive whole rupee amount on every row.",
  incomplete_line: "Complete every row or remove unused rows before posting.",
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
        document.querySelector(selector)?.click();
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
      <Session lang={lang} />
    </>
  );
}
function Session({ lang }) {
  const [saved, setSaved] = useState(() => {
    try {
      const data = JSON.parse(localStorage.getItem("active-v8"));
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
          config.mode === "Tutorial" ? 0 : (config.auditStartAfter ?? 2),
        ),
        lang,
      ),
    [
      config.seed,
      config.support,
      config.hard,
      config.difficulty,
      config.auditStartAfter,
      config.mode,
    ],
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
  const [auditDraft, setAuditDraft] = useState(null);
  const [auditState, setAuditState] = useState("pending");
  const [auditProgress, setAuditProgress] = useState(null);
  const auditProgressRef = useRef(null);
  const posting = useRef(false);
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
        localStorage.removeItem("active-v8");
        return;
      }
      localStorage.setItem(
        "active-v8",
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
          hintAttemptStart,
          shown,
          previous,
          auditState,
          auditProgress: auditProgressRef.current,
          auditEvidence,
          auditDraft,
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
    setHintAttemptStart(saved.hintAttemptStart ?? 0);
    show(saved.shown);
    remember(saved.previous);
    setAuditState(saved.auditState);
    setAuditProgress(saved.auditProgress || null);
    auditProgressRef.current = saved.auditProgress || null;
    posting.current = Boolean(saved.result?.correct);
    setAuditEvidence(saved.auditEvidence);
    setAuditDraft(saved.auditDraft || null);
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
    setSession(makeSessionId());
    setPreAnswers({});
    setPostAnswers({});
    setEventIndex(0);
    setLedger({});
    setLines([blankLine(), blankLine()]);
    setResult(null);
    setHintsRemaining(TOTAL_HINTS);
    setEventHintUsed(false);
    setHintAttemptStart(0);
    setDecisionChoice(null);
    setAttempts(0);
    setErrors({});
    setEventLog([]);
    show(false);
    remember(null);
    setActiveTab("statements");
    setAuditDraft(null);
    setAuditEvidence(null);
    setAuditState("pending");
    setAuditProgress(null);
    auditProgressRef.current = null;
    posting.current = false;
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
    try {
      setSaved(JSON.parse(localStorage.getItem("active-v8")));
    } catch {
      setSaved(null);
    }
    setReviewIndex(null);
    setPhase("welcome");
  }
  if (phase === "welcome")
    return (
      <>
        <Welcome
          lang={lang}
          sandbox={() => openSandbox(true)}
          resume={saved ? resume : null}
          onStart={begin}
          onInstructor={() => setRoom("teacher")}
        />
      </>
    );
  if (phase === "pretest")
    return (
      <>
        <button className="page-back" onClick={() => setPhase("welcome")}>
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
          record={record}
          onReplay={() => window.location.reload()}
          onInstructor={() => setRoom("teacher")}
        />
      </>
    );

  const check = (prediction) => {
    if (posting.current || result?.correct) return;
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
      (!journalIssue(lines) && entriesMatch(lines, event.solution)) ||
      (event.audit &&
        auditState === "accepted" &&
        entriesMatch(lines, event.audit.proposal))
    ) {
      posting.current = true;
      remember(ledger);
      const postedEntry =
        event.audit &&
        auditState === "accepted" &&
        !event.audit.valid &&
        entriesMatch(lines, event.audit.proposal)
          ? event.audit.proposal
          : event.solution;
      setLedger(applyEntry(ledger, postedEntry));
      setResult({
        correct: true,
        message:
          (postedEntry === event.solution
            ? event.takeaway
            : "You accepted flawed advice, so its entry is now in your books. The difference will appear at reconciliation. ") +
          " " +
          predictionFeedback,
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
          postedProposal: postedEntry === event.audit?.proposal,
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
    posting.current = false;
    show(false);
    remember(null);
    startClock(Date.now());
    if (eventIndex === events.length - 1) {
      setPhase("posttest");
      return;
    }
    setEventIndex((current) => current + 1);
    setLines([blankLine(), blankLine()]);
    setResult(null);
    setEventHintUsed(false);
    setHintAttemptStart(0);
    setAuditState("pending");
    setAuditProgress(null);
    auditProgressRef.current = null;
    setAuditEvidence(null);
    setAuditDraft(null);
    setDecisionChoice(null);
    setAttempts(0);
  };
  const decideAudit = (decision, evidence) => {
    setAuditState(decision);
    setAuditEvidence(evidence);
    setLines([blankLine(), blankLine()]);
  };
  const saveAuditProgress = (progress) => {
    auditProgressRef.current = progress;
    setAuditProgress(progress);
    try {
      const current = JSON.parse(localStorage.getItem("active-v8"));
      if (current?.version === version && current.sessionId === sessionId)
        localStorage.setItem(
          "active-v8",
          JSON.stringify({ ...current, auditProgress: progress }),
        );
    } catch {}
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
    posting.current = true;
    setLedger(applyEntry(ledger, solution));
    setLines([blankLine(), blankLine()]);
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
      <div className="app-shell">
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
                    setEventIndex(0);
                    setLines([blankLine(), blankLine()]);
                    setResult(null);
                    setEventHintUsed(false);
                    setHintAttemptStart(0);
                    setAuditState("pending");
                    setAuditProgress(null);
                    auditProgressRef.current = null;
                    posting.current = false;
                    setAuditEvidence(null);
                    setAuditDraft(null);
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
          <section className="event-panel">
            {reviewIndex !== null && (
              <section
                className="previous-event"
                aria-label="Previous event review"
              >
                <p>
                  Reviewing event {reviewIndex + 1} of {events.length}. Your
                  current entry and books are saved.
                </p>
                <h1>{events[reviewIndex].title}</h1>
                <p>{events[reviewIndex][lang] || events[reviewIndex].story}</p>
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
              {config.mode === "Tutorial" && (
                <div className="tutorial-cue">
                  <b>Guided tutorial · Step {eventIndex + 1}</b>
                  <p>
                    Read the event, predict what changes, and try the entry. Use
                    a hint if you get stuck.
                  </p>
                  <small>
                    This walkthrough uses a fixed case. Practice gives you a
                    fresh mix of transactions.
                  </small>
                </div>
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
                <p>
                  {t(
                    event.audit && (!config.commitFirst || auditDraft)
                      ? "Decide whether to trust this entry."
                      : event.prompt,
                    event.audit && (!config.commitFirst || auditDraft)
                      ? "निर्णय लें कि इस प्रविष्टि पर भरोसा करें या नहीं।"
                      : event.solution
                        ? "आज का लेनदेन दर्ज करें।"
                        : "पहला कदम चुनें।",
                    event.audit && (!config.commitFirst || auditDraft)
                      ? "Faisla karo ki is entry par bharosa karna hai ya nahi."
                      : event.solution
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
                  statements={statements}
                  eventLog={eventLog}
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
                      onDecision={decideAudit}
                      ledger={result?.correct && previous ? previous : ledger}
                      accounts={accounts}
                      commitFirst={config.commitFirst}
                      lines={lines}
                      priorAudits={eventLog.map((x) => x.audit).filter(Boolean)}
                      initialDraft={auditDraft}
                      onSaveDraft={setAuditDraft}
                      progress={auditProgress}
                      onProgress={saveAuditProgress}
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
                    posting.current = false;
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
