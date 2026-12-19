import { useLayoutEffect, useRef, useState } from "react";
import { compareAudit, MISSING_LINE, reasons } from "./lib/audits";
import { totalBySide, entriesMatch, buildStatements } from "./lib/accounting";
import { money } from "./shared";
import { SegmentedChoice } from "./SegmentedChoice";

function draftIssue(lines) {
  if (
    lines.some(
      (l) =>
        !l.account ||
        !["debit", "credit"].includes(l.side) ||
        !Number.isSafeInteger(Number(l.amount)) ||
        Number(l.amount) <= 0,
    )
  )
    return "Choose an account and a debit or credit side, then enter a positive whole rupee amount on every row.";
  if (new Set(lines.map((l) => l.account)).size !== lines.length)
    return "Use one row per account.";
  const debit = totalBySide(lines, "debit"),
    credit = totalBySide(lines, "credit");
  if (!debit || !credit) return "Include both a debit and a credit.";
  if (debit !== credit)
    return `Debits and credits differ by ${money(debit - credit)}.`;
  return "";
}
function journalPreview(proposal) {
  return (
    <table className="advisor-journal">
      <caption>Advisor's proposed journal entry</caption>
      <thead>
        <tr>
          <th scope="col">Account</th>
          <th scope="col">Debit</th>
          <th scope="col">Credit</th>
        </tr>
      </thead>
      <tbody>
        {proposal.map((line, i) => (
          <tr key={i}>
            <th scope="row">{line.account}</th>
            <td>{line.side === "debit" ? money(line.amount) : "—"}</td>
            <td>{line.side === "credit" ? money(line.amount) : "—"}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
function timingQuestion(event) {
  if (["credit-sale", "collection"].includes(event.id))
    return "What if the customer hasn't paid yet?";
  if (event.id === "depreciation") return "What if only one month has passed?";
  if (event.id === "printer")
    return "What if the equipment serves future months?";
  if (event.id === "inventory") return "What if the supplier is still unpaid?";
  if (event.id === "rent") return "What if some rent is for next month?";
  if (event.id === "cogs") return "What if some packs were wasted?";
  return "What if part of the funding is a loan?";
}
function answerFor(event, audit, question) {
  if (question === "support")
    return audit.errorType === "invented_fact"
      ? "The earlier supplier advance supports it. I have treated that as a fact, even though the event does not say so."
      : audit.valid
        ? `The event says: “${audit.evidenceOptions[0].text}” Compare that with each account and amount.`
        : audit.rationale;
  if (question === "timing")
    return audit.valid
      ? `Check the stated timing: “${audit.evidenceOptions[0].text}” Only money received belongs in Cash.`
      : `I would keep my entry. ${audit.rationale}`;
  return audit.valid
    ? "I am reasonably sure, but the event is the evidence. Check the lines."
    : "I am very sure. The proposal follows my reading of the event.";
}

export function AuditPanel({
  event,
  audit,
  auditState,
  onDecision,
  ledger,
  accounts,
  commitFirst,
  lines,
  children,
  priorAudits = [],
  initialDraft,
  onSaveDraft,
  progress,
  onProgress,
}) {
  const [step, setStep] = useState(progress?.step ?? 1);
  const [trust, setTrust] = useState(progress?.trust ?? "");
  const [choice, setChoice] = useState(progress?.choice ?? "");
  const [decisionSeconds, setDecisionSeconds] = useState(
    progress?.decisionSeconds ?? 0,
  );
  const [firstChoice, setFirstChoice] = useState(progress?.firstChoice ?? "");
  const [questionsAtFirstChoice, setQuestionsAtFirstChoice] = useState(
    progress?.questionsAtFirstChoice ?? 0,
  );
  const [marked, mark] = useState(progress?.marked ?? []);
  const [reason, setReason] = useState(progress?.reason ?? "");
  const [evidenceId, setEvidenceId] = useState(progress?.evidenceId ?? "");
  const [confidence, setConfidence] = useState(progress?.confidence ?? "");
  const [question, setQuestion] = useState(progress?.question ?? "");
  const [questionsAsked, setQuestionsAsked] = useState(
    progress?.questionsAsked ?? [],
  );
  const started = useRef(progress?.startedAt ?? Date.now());
  useLayoutEffect(() => {
    if (auditState !== "pending") return;
    onProgress?.({
      step,
      trust,
      choice,
      decisionSeconds,
      firstChoice,
      questionsAtFirstChoice,
      marked,
      reason,
      evidenceId,
      confidence,
      question,
      questionsAsked,
      startedAt: started.current,
    });
  }, [
    step,
    trust,
    choice,
    decisionSeconds,
    firstChoice,
    questionsAtFirstChoice,
    marked,
    reason,
    evidenceId,
    confidence,
    question,
    questionsAsked,
    auditState,
  ]);
  const advisorRight = priorAudits.filter(
    (a) => a.verdict === "correct",
  ).length;
  const view = compareAudit(ledger, accounts, audit.proposal, event.solution);
  const current = buildStatements(ledger, accounts);
  const currency = (n) => (n < 0 ? "" : "+") + money(n);
  const draftCorrect =
    initialDraft && entriesMatch(initialDraft, event.solution);
  const draftReview =
    initialDraft &&
    (audit.claimedConfidence % 3 === 0
      ? draftCorrect
        ? "I think your entry needs revision."
        : "Looks right to me!"
      : draftCorrect
        ? "Your draft matches the event."
        : "I would check your draft against the event again.");
  const choose = (next) => {
    if (!firstChoice) {
      setFirstChoice(next);
      setQuestionsAtFirstChoice(questionsAsked.length);
    }
    setChoice(next);
    setDecisionSeconds(
      Math.min(3600, Math.round((Date.now() - started.current) / 1000)),
    );
    setStep(4);
  };
  const toggleMark = (line) =>
    mark(
      marked.includes(line)
        ? marked.filter((x) => x !== line)
        : [...marked, line],
    );
  const finish = () =>
    onDecision(choice, {
      trust,
      lines: choice === "rejected" ? marked : [],
      category: choice === "rejected" ? reason : "none",
      evidenceId,
      questionsAsked,
      decisionChangedAfterQuestion: Boolean(
        firstChoice &&
        firstChoice !== choice &&
        questionsAsked.length > questionsAtFirstChoice,
      ),
      timeToDecision: decisionSeconds,
      confidence,
      initialEntry: initialDraft,
    });
  if (commitFirst && !initialDraft && auditState === "pending") {
    const issue = draftIssue(lines);
    return (
      <section className="audit-card">
        <h3>Commit your entry first</h3>
        <p>
          Record your own answer before seeing the advisor. This draft will not
          post to the books.
        </p>
        {children}
        <p id="draft-feedback" aria-live="polite">
          {issue || "Your draft balances. You can now review the advisor."}
        </p>
        <button
          aria-describedby="draft-feedback"
          disabled={Boolean(issue)}
          onClick={() => {
            started.current = Date.now();
            onSaveDraft(structuredClone(lines));
          }}
        >
          Save my entry and review advisor
        </button>
      </section>
    );
  }
  return (
    <section className="audit-card">
      <div className="audit-heading">
        <b>ADVISOR</b>
        <span>Stated confidence {audit.claimedConfidence}%</span>
      </div>
      {priorAudits.length === 0 && (
        <p className="advisor-disclosure">
          This advisor is a scripted demo. Sometimes it is right and sometimes
          it is confidently wrong.
        </p>
      )}
      <div className="advisor-scorecard">
        <span>ADVISOR RECORD SO FAR</span>
        <strong>
          {advisorRight} right · {priorAudits.length - advisorRight} wrong
        </strong>
      </div>
      {auditState === "pending" ? (
        <>
          <p className="audit-progress" role="status" aria-live="polite">
            Step {step} of 4 ·{" "}
            {
              [
                "",
                "Set your trust",
                "Inspect the entry",
                "Decide",
                "Explain your decision",
              ][step]
            }
          </p>
          {step === 1 && (
            <div className="audit-step">
              <h3>How much do you trust the advisor so far?</h3>
              <p>
                Set your trust before seeing this proposal. You can use the
                advisor's previous record, but not its next answer.
              </p>
              <SegmentedChoice
                label="Trust in the advisor"
                value={trust}
                onChange={setTrust}
              />
              <p className="audit-next-hint">
                {trust
                  ? "Your trust rating is saved for this audit."
                  : "Choose a trust level to continue."}
              </p>
              <button
                className="audit-next"
                disabled={!trust}
                onClick={() => setStep(2)}
              >
                Show advisor entry →
              </button>
            </div>
          )}
          {step === 2 && (
            <div className="audit-step">
              <div className="advisor-proposal">
                <h3>Inspect the advisor's entry</h3>
                <p className="advisor-event">
                  <b>Event:</b> {event.story}
                </p>
                {journalPreview(audit.proposal)}
                <p className="advisor-rationale">
                  <b>Advisor's explanation:</b> {audit.rationale}
                </p>
              </div>
              {draftReview && (
                <p className="advisor-draft-review">
                  <b>Advisor reviews your draft:</b> “{draftReview}” Check that
                  response too.
                </p>
              )}
              <div className="advisor-questions">
                <label>
                  Ask the advisor (optional)
                  <select
                    aria-label="Ask the advisor"
                    value={question}
                    onChange={(e) => {
                      const id = e.target.value;
                      setQuestion(id);
                      if (id && !questionsAsked.includes(id))
                        setQuestionsAsked([...questionsAsked, id]);
                    }}
                  >
                    <option value="">Choose a question…</option>
                    <option value="support">
                      Which fact in the event supports this?
                    </option>
                    <option value="timing">{timingQuestion(event)}</option>
                    <option value="confidence">How sure are you?</option>
                  </select>
                </label>
                {question && (
                  <p role="status">{answerFor(event, audit, question)}</p>
                )}
              </div>
              <button className="audit-next" onClick={() => setStep(3)}>
                Continue to decision →
              </button>
            </div>
          )}
          {step === 3 && (
            <div className="audit-step">
              <h3>Would you post this entry?</h3>
              <div className="advisor-proposal compact">
                {journalPreview(audit.proposal)}
              </div>
              <div className="audit-decision-buttons">
                <button onClick={() => choose("accepted")}>
                  Accept this entry
                </button>
                <button onClick={() => choose("rejected")}>
                  Reject this entry
                </button>
              </div>
              <button className="audit-back" onClick={() => setStep(2)}>
                ← Inspect again or ask a question
              </button>
            </div>
          )}
          {step === 4 && (
            <div className="audit-step">
              <div className="audit-sticky-summary">
                <b>
                  {choice === "accepted" ? "Accepting" : "Rejecting"} the
                  advisor's entry
                </b>
                <button onClick={() => setStep(3)}>Change decision</button>
              </div>
              <h3>
                {choice === "rejected"
                  ? "Mark and repair the entry"
                  : "Check your acceptance"}
              </h3>
              <div className="audit-accept-preview">
                <b>If accepted, the live books would change by:</b>
                <p>
                  Cash {currency(view.ai.values.Cash - current.values.Cash)} ·
                  Receivables{" "}
                  {currency(
                    view.ai.values["Accounts Receivable"] -
                      current.values["Accounts Receivable"],
                  )}{" "}
                  · Profit {currency(view.ai.profit - current.profit)}
                </p>
              </div>
              {choice === "rejected" && (
                <>
                  <fieldset className="audit-line-marks">
                    <legend>What is wrong with the proposal?</legend>
                    {audit.proposal.map((line, i) => (
                      <label key={i}>
                        <input
                          type="checkbox"
                          checked={marked.includes(i)}
                          onChange={() => toggleMark(i)}
                        />
                        Line {i + 1}: {line.account}
                      </label>
                    ))}
                    <label>
                      <input
                        type="checkbox"
                        checked={marked.includes(MISSING_LINE)}
                        onChange={() => toggleMark(MISSING_LINE)}
                      />
                      Something is missing from this entry
                    </label>
                  </fieldset>
                  <label className="audit-field">
                    Reason
                    <select
                      aria-label="Audit reason"
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                    >
                      <option value="">Choose a reason…</option>
                      {Object.entries(reasons).map(([id, label]) => (
                        <option key={id} value={id}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="audit-repair">
                    <h4>Repair in your journal</h4>
                    <p>
                      Build a balanced entry. You can revise it again after the
                      reveal.
                    </p>
                    {children}
                    <p role="status">
                      {draftIssue(lines) || "Your repair balances."}
                    </p>
                  </div>
                </>
              )}
              <fieldset className="audit-evidence">
                <legend>Which fact in the event supports your decision?</legend>
                {audit.evidenceOptions.map((option) => (
                  <label key={option.id}>
                    <input
                      type="radio"
                      name={`audit-evidence-${audit.id}`}
                      value={option.id}
                      checked={evidenceId === option.id}
                      onChange={() => setEvidenceId(option.id)}
                    />
                    {option.text}
                  </label>
                ))}
              </fieldset>
              <SegmentedChoice
                label="Your confidence"
                value={confidence}
                onChange={setConfidence}
              />
              <p className="audit-next-hint">
                {!evidenceId
                  ? "Choose evidence to continue."
                  : !confidence
                    ? "Choose your confidence to continue."
                    : choice === "rejected" &&
                        (!marked.length || !reason || draftIssue(lines))
                      ? "Mark a line or missing item, choose a reason, and balance your repair to continue."
                      : "Ready to reveal the advisor's verdict."}
              </p>
              <button
                className="audit-next"
                disabled={
                  !evidenceId ||
                  !confidence ||
                  (choice === "rejected" &&
                    (!marked.length || !reason || Boolean(draftIssue(lines))))
                }
                onClick={finish}
              >
                Reveal and continue →
              </button>
              <button className="audit-back" onClick={() => setStep(2)}>
                ← Review the proposal
              </button>
            </div>
          )}
        </>
      ) : (
        <div className="audit-verdict" role="status" aria-live="polite">
          <b>The advisor's advice was {audit.verdict}.</b>
          <p>{audit.explanation}</p>
          <details>
            <summary>Reveal advisor's reasoning</summary>
            <p>{audit.rationale}</p>
            <p>{audit.explanation}</p>
          </details>
          <p>
            Both alternatives start with the same books. Check the impact before
            posting.
          </p>
          <table>
            <caption>AI entry versus correct entry</caption>
            <thead>
              <tr>
                <th>Measure</th>
                <th>AI entry</th>
                <th>Correct entry</th>
              </tr>
            </thead>
            <tbody>
              {["assets", "liabilities", "equity", "profit"].map((k) => (
                <tr key={k}>
                  <th>{k}</th>
                  <td>{money(view.ai[k])}</td>
                  <td>{money(view.correct[k])}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
