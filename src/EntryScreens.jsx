import { useState } from "react";
import { MiniMark, TOTAL_HINTS } from "./shared";
function InstructorButton({ onClick }) {
  return (
    <button className="instructor-trigger" onClick={onClick}>
      Teachers · Instructor mode
    </button>
  );
}
export function Welcome({
  onStart,
  onInstructor,
  resume,
  finished,
  lang,
  sandbox,
}) {
  const [difficulty, setDifficulty] = useState("standard");
  const t = (en, hi, h) => (lang === "hi" ? hi : lang === "hinglish" ? h : en);
  return (
    <main className="welcome-shell">
      <nav className="welcome-nav">
        <div className="brand">
          <MiniMark />
          <span>BOOKS DON’T LIE</span>
        </div>
        <div className="roles">
          <button onClick={() => onStart(null)}>
            {t(
              "Students · Join class",
              "विद्यार्थी · कक्षा में जुड़ें",
              "Students · Class join karo",
            )}
          </button>
          <InstructorButton onClick={onInstructor} />
        </div>
      </nav>
      <section className="welcome-grid">
        <div className="welcome-copy">
          <p className="eyebrow">ACCOUNTING LAB · 35 DAYS</p>
          <h1>
            {t("Run the business.", "व्यवसाय चलाएँ।", "Business chalao.")}
            <br />
            <em>{t("Build the books.", "हिसाब बनाएँ।", "Hisaab rakho.")}</em>
          </h1>
          <p className="welcome-lede">
            {t(
              "First time here? Start with the guided tutorial. Follow one business from its first deposit to a cash crisis.",
              "पहली बार आए हैं? निर्देशित अभ्यास से शुरू करें। पहली जमा से नकदी की कमी तक हर लेनदेन समझें।",
              "Pehli baar? Guided tutorial se shuru karo. Pehli deposit se cash crisis tak har transaction samjho.",
            )}
          </p>
          {resume && (
            <button className="resume-case" onClick={resume}>
              {finished ? "Reopen saved report" : "Resume saved attempt"} →
            </button>
          )}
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
            {t("Guided tutorial", "निर्देशित अभ्यास", "Guided tutorial")}{" "}
            <span>→</span>
          </button>
          <p className="mode-description">
            Open the PrintForge case file. Review evidence, keep notes and post
            entries across 35 business days.
          </p>
          <div className="modes">
            <section
              className="classroom-entry"
              aria-labelledby="classroom-heading"
            >
              <h2 id="classroom-heading">Classroom mode</h2>
              <p>
                Join your instructor’s class for your own case and an
                automatically assigned seat. Instructors can create a class and
                follow the results.
              </p>
              <div className="classroom-actions">
                <button onClick={() => onStart(null)}>Join a class</button>
                <button onClick={onInstructor}>Create or manage a class</button>
              </div>
            </section>
            <label>
              Practice difficulty{" "}
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value)}
              >
                <option value="guided">Foundation</option>
                <option value="standard">Mixed</option>
                <option value="hard">Hard</option>
              </select>
            </label>
            <button
              onClick={() =>
                onStart({
                  mode: "Practice",
                  difficulty,
                  seed: Math.floor(Math.random() * 1000000),
                })
              }
            >
              New practice case
            </button>
            <p className="mode-description">
              Foundation has simpler transactions and account explanations; Hard
              favours compound entries and uses account names only. Each new
              case has a different event mix.
            </p>
            <button onClick={sandbox}>Free practice sandbox</button>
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

export function Assessment({
  lang,
  kind,
  onSubmit,
  assessments,
  answers,
  setAnswers,
}) {
  const t = (en, hi, h) => (lang === "hi" ? hi : lang === "hinglish" ? h : en);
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
            ? t(
                "What do you already notice?",
                "आप पहले से क्या जानते हैं?",
                "Abhi kya jaante ho?",
              )
            : t(
                "What changed in your thinking?",
                "आपकी समझ में क्या बदलाव आया?",
                "Ab kya seekha?",
              )}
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
            {kind === "pre"
              ? t("Start the simulation", "अभ्यास शुरू करें", "Practice shuru karo")
              : t(
                  "See my learning report",
                  "मेरी रिपोर्ट देखें",
                  "Report dekho",
                )}{" "}
            →
          </button>
        </div>
      </section>
    </main>
  );
}
