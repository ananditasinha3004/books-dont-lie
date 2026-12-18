import { useEffect, useState } from "react";
import { compareAudit, reasons } from "./lib/audits";
import { totalBySide } from "./lib/accounting";
import { money } from "./shared";

function draftIssue(lines) {
  if (
    lines.some(
      (l) =>
        !l.account ||
        !Number.isSafeInteger(Number(l.amount)) ||
        Number(l.amount) <= 0,
    )
  )
    return "Choose an account and enter a positive whole rupee amount on every row.";
  if (new Set(lines.map((l) => l.account)).size !== lines.length)
    return "Use one row per account.";
  const debit = totalBySide(lines, "debit");
  const credit = totalBySide(lines, "credit");
  if (!debit || !credit) return "Include both a debit and a credit.";
  if (!Number.isSafeInteger(debit) || !Number.isSafeInteger(credit))
    return "Check the amounts. The total is too large.";
  if (debit !== credit)
    return `${debit > credit ? "Debits" : "Credits"} exceed ${debit > credit ? "credits" : "debits"} by ${money(debit - credit)}.`;
  return "";
}
export function AuditPanel({
  event,
  evidence,
  audit,
  auditState,
  onDecision,
  saveDraft,
  ledger,
  accounts,
  commitFirst,
  lines,
  children,
}) {
  const [initial, setInitial] = useState(evidence?.initialEntry || null);
  const [marked, mark] = useState(evidence?.lines || []);
  const [category, setCategory] = useState(evidence?.category || "");
  const [confidence, setConfidence] = useState(evidence?.confidence || "");
  const [reason, explain] = useState(evidence?.reason || "");
  const [comparison, setComparison] = useState(evidence?.comparison || null);
  useEffect(() => {
    if (auditState === "pending")
      saveDraft?.({
        initialEntry: initial,
        lines: marked,
        category,
        confidence,
        reason,
      });
  }, [auditState, initial, marked, category, confidence, reason, saveDraft]);
  if (commitFirst && !initial && auditState === "pending") {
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
          {issue ||
            "Your draft balances. You can now review the advisor’s entry."}
        </p>
        <button
          aria-describedby="draft-feedback"
          disabled={Boolean(issue)}
          onClick={() => setInitial(structuredClone(lines))}
        >
          Save my entry and reveal advisor
        </button>
      </section>
    );
  }
  const decide = (decision) => {
    setComparison(
      compareAudit(ledger, accounts, audit.proposal, event.solution),
    );
    onDecision(decision, {
      lines: marked,
      line: marked.length ? String(marked[0]) : "none",
      category,
      confidence,
      reason,
      comparison: compareAudit(
        ledger,
        accounts,
        audit.proposal,
        event.solution,
      ),
      initialEntry: initial,
    });
  };
  const view =
    comparison ||
    compareAudit(ledger, accounts, audit.proposal, event.solution);
  const currency = (n) =>
    (n < 0 ? "−" : "") + "₹" + Math.abs(n).toLocaleString("en-IN");
  return (
    <section className="audit-card">
      <div className="audit-heading">
        <b>CASE ADVISOR</b>
        <span>
          Scripted example · Stated confidence {audit.claimedConfidence}%
        </span>
      </div>
      <blockquote>“{audit.rationale}”</blockquote>
      <div className="proposal-lines">
        {audit.proposal.map((l, i) => (
          <div key={i}>
            <span>Line {i + 1}</span>
            <span>{l.side === "debit" ? "DR" : "CR"}</span>
            <b>{l.account}</b>
            <strong>{currency(l.amount)}</strong>
          </div>
        ))}
      </div>
      {auditState === "pending" ? (
        <div className="audit-actions">
          <fieldset>
            <legend>Mark any incorrect lines</legend>
            {audit.proposal.map((l, i) => (
              <label key={i}>
                <input
                  type="checkbox"
                  checked={marked.includes(i)}
                  onChange={(e) =>
                    mark(
                      e.target.checked
                        ? [...marked, i]
                        : marked.filter((x) => x !== i),
                    )
                  }
                />
                Line {i + 1}: {l.account}
              </label>
            ))}
          </fieldset>
          <label>
            Reason
            <select
              aria-label="Audit reason"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="">Choose…</option>
              <option value="none">No error found</option>
              {Object.entries(reasons).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Evidence and reason
            <textarea
              aria-label="Evidence and reason"
              value={reason}
              onChange={(e) => explain(e.target.value)}
              maxLength={500}
            />
          </label>
          <label>
            Your confidence
            <select
              aria-label="Your confidence"
              value={confidence}
              onChange={(e) => setConfidence(e.target.value)}
            >
              <option value="">Choose…</option>
              {["low", "medium", "high"].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <button
            className="accept"
            disabled={!confidence || !category}
            onClick={() => decide("accepted")}
          >
            Accept &amp; verify
          </button>
          <button
            className="reject"
            disabled={!confidence || !category}
            onClick={() => decide("rejected")}
          >
            Reject &amp; repair
          </button>
        </div>
      ) : (
        <div className="audit-verdict" role="status" aria-live="polite">
          <b>The advisor’s advice was {audit.verdict}.</b>
          <p>{audit.explanation}</p>
          <details>
            <summary>Reveal advisor’s reasoning</summary>
            <p>{audit.rationale}</p>
            <p>{audit.explanation}</p>
          </details>
          <p>
            Statement totals immediately after this event. Both alternatives
            start with the same books.
          </p>
          <table>
            <caption>AI entry versus correct entry</caption>
            <thead>
              <tr>
                <th scope="col">Measure</th>
                <th scope="col">AI entry</th>
                <th scope="col">Correct entry</th>
              </tr>
            </thead>
            <tbody>
              {["assets", "liabilities", "equity", "profit"].map((k) => (
                <tr key={k}>
                  <th scope="row">{k}</th>
                  <td>{currency(view.ai[k])}</td>
                  <td>{currency(view.correct[k])}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p>Verify or repair the entry below before posting.</p>
        </div>
      )}
    </section>
  );
}
