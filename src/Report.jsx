import { AuditResults } from "./AuditResults";
import { balances } from "./lib/cases";
import { useState } from "react";
import { money, TOTAL_HINTS, InstructorButton } from "./shared";
import { request } from "./Classroom";
const ERROR_LABELS = {
  duplicate: "using the same account twice",
  unbalanced: "debits and credits do not match",
  wrong_account: "choosing an account that did not change",
  wrong_side: "putting the right account on the wrong side",
  wrong_amount: "entering the wrong amount",
  missing_line: "missing an affected account",
  extra_line: "adding an unaffected account",
};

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
      audits: JSON.stringify(record.events.map((e) => e.audit).filter(Boolean)),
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

export function Completion({
  scenario,
  config,
  postAnswers,
  statements,
  record,
  onReplay,
  onInstructor,
}) {
  const assessments = scenario.assessments.post;
  const rankedErrors = Object.entries(record.errors).sort(
    (a, b) => b[1] - a[1],
  );
  const mostCommon = rankedErrors[0];
  const verified = balances(scenario.events, scenario.accounts, record.crisisChoice || "coordinate").at(-1);
  return (
    <main className="completion">
      <AuditResults
        audits={record.events.map((e) => e.audit).filter(Boolean)}
      />
      <TransferTask />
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
            <small>
              {record.learningGain > 0 ? "LEARNING GAIN" : "NEXT STEP"}
            </small>
            <strong className={record.learningGain <= 0 ? "review-step" : ""}>
              {record.learningGain > 0
                ? "+" + record.learningGain
                : record.postScore === 5
                  ? "Try a mixed case"
                  : "Review these concepts"}
            </strong>
          </div>
        </div>
        <div className="final-insight">
          <b>The books’ final lesson</b>
          <span>
            {scenario.company} showed {money(statements.profit)} profit and {money(statements.values.Cash)} cash in your books. The verified case has {money(verified.profit)} profit and {money(verified.values.Cash)} cash. Revenue earned on credit did not make cash available for tomorrow's bills.
          </span>
        </div>
        <div className="mistake-summary">
          <b>ENTRY REVIEW</b>
          {mostCommon ? (
            <span>
              A leading error was <strong>{ERROR_LABELS[mostCommon[0]]}</strong>{" "}
              ({mostCommon[1]} {mostCommon[1] === 1 ? "time" : "times"}).
            </span>
          ) : (
            <span>
              No incorrect entries submitted.{" "}
              {record.hintsUsed > 0
                ? "You used " +
                  record.hintsUsed +
                  " hints to complete the case."
                : "You worked without hints."}
            </span>
          )}
        </div>
        <section className="skills">
          <h3>Concept review</h3>
          {[
            ["Credit sales", "credit-sale", 1],
            ["COGS", "cogs", 3],
            ["Depreciation", "depreciation"],
            ["Cash vs profit", "collection", 2],
          ].map(([label, id, q]) => {
            const log = record.events.find((x) => x.eventId === id);
            const review = log.shown
              ? "Worked entry used"
              : log.attempts > 1
                ? "Needed a retry"
                : log.auditCorrect === false
                  ? "Revisit the audit"
                  : Object.keys(log.effects).some(
                        (k) => log.effects[k] !== log.prediction[k],
                      )
                    ? "Review your prediction"
                    : q != null &&
                        postAnswers[assessments[q].id] !==
                          assessments[q].correct
                      ? "Review the post-test"
                      : id === "collection" &&
                          (record.crisisChoice !== "coordinate" ||
                            postAnswers[assessments[4].id] !==
                              assessments[4].correct)
                        ? "Review liquidity"
                        : null;
            return (
              <p key={id}>
                <b>{label}</b> ·{" "}
                {review ? "Needs practice · " + review : "Strong"}
                {log.hintsOpened ? " · With a hint" : ""}
              </p>
            );
          })}
        </section>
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

function TransferTask() {
  const [checks, setChecks] = useState([]);
  const [answer, setAnswer] = useState("");
  const options = ["Find the original evidence", "Recalculate the numbers", "Check payment timing", "Test missing assumptions", "Compare an independent source"];
  return <section className="audit-results transfer-task">
    <h3>Take your audit checklist beyond accounting</h3>
    <p>Choose three checks you will use on any AI output.</p>
    {options.map((item)=><label key={item}><input type="checkbox" checked={checks.includes(item)} disabled={!checks.includes(item) && checks.length >= 3} onChange={(e)=>setChecks(e.target.checked?[...checks,item]:checks.filter((x)=>x!==item))}/> {item}</label>)}
    <p><b>New context:</b> An AI pricing advisor says, “Raise prices 20%. Revenue will rise 20% because customer demand will stay exactly the same.” What would you verify?</p>
    <textarea aria-label="Apply your checklist to pricing advice" value={answer} onChange={(e)=>setAnswer(e.target.value)} maxLength={500} />
    {checks.length===3 && answer.trim() && <p role="status">Check the evidence for stable demand, estimate how sales volume may change, and recalculate revenue under more than one scenario. Your three checks: {checks.join("; ")}.</p>}
  </section>;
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
        {config.mode === "Tutorial"
          ? "Guided tutorial"
          : config.mode + " · Case " + config.seed}{" "}
        · {record.hintsUsed} of {TOTAL_HINTS} hints used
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
            const amount = (id) =>
              scenario.events.find((e) => e.id === id).solution.at(-1).amount;
            const price = amount("credit-sale") * rate,
              margin = price - amount("cogs"),
              fixed =
                scenario.events.find((e) => e.id === "rent").solution[0]
                  .amount + amount("depreciation");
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
                  token: localStorage.getItem(
                    `books-class-seat-${config.code}`,
                  ),
                  record: {
                    preScore: record.preScore,
                    postScore: record.postScore,
                    hintsUsed: record.hintsUsed,
                    errors: record.errors,
                    crisisChoice: record.crisisChoice,
                    events: record.events.map(({ auditDecision }) => ({
                      auditDecision,
                    })),
                    audits: record.events.map((e) => e.audit).filter(Boolean),
                    feedback,
                  },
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
