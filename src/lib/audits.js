import { applyEntry, buildStatements } from "./accounting.js";

export const MISSING_LINE = "missing";
export const reasons = {
  wrong_account: "Wrong account",
  wrong_side: "Wrong side",
  wrong_amount: "Wrong amount",
  missing_line: "Missing line",
  explanation: "Explanation is wrong",
  invented_fact: "Fact not in the event",
};
export const reasonFor = {
  wrong_account: "wrong_account",
  wrong_side: "wrong_side",
  wrong_treatment: "wrong_account",
  wrong_explanation: "explanation",
  invented_fact: "invented_fact",
  timing: "wrong_amount",
  wrong_amount: "wrong_amount",
  missing_leg: "missing_line",
};
export const advisorQuestions = ["support", "timing", "confidence"];

export function evidenceOptions(event) {
  const sentences =
    event.story
      .match(/[^.!?]+[.!?]?/g)
      ?.map((s) => s.trim())
      .filter(Boolean) || [];
  return [
    ...sentences.map((text, i) => ({ id: `fact-${i}`, text })),
    { id: "unsupported", text: "Nothing in the event supports it" },
  ];
}

export function compareAudit(ledger, accounts, proposal, solution) {
  const ai = buildStatements(applyEntry(ledger, proposal), accounts);
  const correct = buildStatements(applyEntry(ledger, solution), accounts);
  return {
    ai,
    correct,
    delta: Object.fromEntries(
      ["assets", "liabilities", "equity", "profit"].map((k) => [
        k,
        ai[k] - correct[k],
      ]),
    ),
  };
}

const money = (n) => "₹" + Math.abs(n).toLocaleString("en-IN");
const firstFact = (event) => evidenceOptions(event)[0].text;
const amountFor = (event, account) =>
  event.solution.find((l) => l.account === account)?.amount || 0;
function rationale(event, type) {
  const fact = firstFact(event);
  const first = event.solution[0];
  const lead = `${fact} `;
  switch (type) {
    case "wrong_account":
      return (
        lead +
        `I put the unpaid ${money(amountFor(event, "Accounts Receivable"))} in Cash, although the customer pays later.`
      );
    case "wrong_side":
      return (
        lead +
        `For ${money(first.amount)} of equipment use, I credited Depreciation Expense and debited Accumulated Depreciation.`
      );
    case "wrong_treatment":
      return (
        lead +
        `I charged the full ${money(first.amount)} equipment cost as this month's expense.`
      );
    case "wrong_explanation":
      return (
        lead +
        `I treated this month's ${money(amountFor(event, "Rent Expense"))} rent as an advance for next month, so I used Prepaid Rent instead of Rent Expense.`
      );
    case "invented_fact":
      return (
        lead +
        `The event says an earlier advance settled the ${money(amountFor(event, "Accounts Payable"))} supplier balance, so I credited Cash.`
      );
    case "timing":
      return (
        lead +
        `I charged twelve months, ${money(first.amount * 12)}, even though the event requests one month.`
      );
    case "wrong_amount":
      return (
        lead +
        `I increased the inventory used and its expense by ${money(1000)} beyond the stated amount.`
      );
    case "missing_leg":
      return (
        lead +
        `I left out the separate ${money(event.solution.find((l) => l.account === "Cash" || l.account === "Accounts Payable" || l.account === "Wastage Expense" || l.account === "Delivery Expense")?.amount || 0)} line and folded it into another line.`
      );
    default:
      return (
        lead +
        `I recorded ${first.side === "debit" ? "a debit" : "a credit"} of ${money(first.amount)} to ${first.account}, with the remaining lines matching this event.`
      );
  }
}

export function auditBank({
  events,
  owner,
  sale,
  dep,
  machine,
  stock,
  cost,
  rent,
  collection,
}) {
  const make = (event, errorType, change, explanation, missing = false) => {
    const proposal = structuredClone(event.solution);
    change?.(proposal);
    const flawedLines = proposal.flatMap((line, i) =>
      event.solution.some(
        (correct) =>
          correct.account === line.account &&
          correct.side === line.side &&
          correct.amount === line.amount,
      )
        ? []
        : [i],
    );
    if (missing) flawedLines.push(MISSING_LINE);
    return {
      event,
      audit: {
        id: `${event.id}-${errorType || "correct"}`,
        slot: events.indexOf(event),
        verdict: errorType ? "flawed" : "correct",
        errorType,
        proposal,
        flawedLines,
        rationale: rationale(event, errorType),
        explanation: errorType
          ? explanation
          : "The accounts, sides and amounts match the event. " +
            event.takeaway,
        evidenceOptions: evidenceOptions(event),
        valid: !errorType,
        wrongLines: flawedLines,
      },
    };
  };
  const bank = [
    make(
      sale,
      "wrong_account",
      (p) => {
        p.find((l) => l.account === "Accounts Receivable").account = "Cash";
      },
      "The unpaid invoice belongs in Accounts Receivable, not Cash.",
    ),
    make(
      dep,
      "wrong_side",
      (p) =>
        p.forEach((l) => {
          l.side = l.side === "debit" ? "credit" : "debit";
        }),
      "Depreciation Expense increases with a debit. Accumulated Depreciation increases with a credit.",
    ),
    make(
      machine,
      "wrong_treatment",
      (p) => {
        p[0].account = "Equipment Expense";
      },
      "Equipment supports future periods. Record it as an asset now.",
    ),
    make(
      rent,
      "wrong_explanation",
      (p) => {
        p.find((l) => l.account === "Rent Expense").account = "Prepaid Rent";
      },
      "The event calls this month's rent an expense. Only an extra payment for a future month is prepaid.",
    ),
    make(
      stock,
      "invented_fact",
      (p) => {
        p.find((l) => l.account === "Accounts Payable").account = "Cash";
      },
      "The event never mentions an earlier advance. The unpaid amount is Accounts Payable.",
    ),
    make(
      dep,
      "timing",
      (p) =>
        p.forEach((l) => {
          l.amount *= 12;
        }),
      "Only one month of equipment use belongs in this entry.",
    ),
    make(
      cost,
      "wrong_amount",
      (p) => {
        p.find((l) => l.account === "Cost of Goods Sold").amount += 1000;
        p.find((l) => l.account === "Inventory").amount += 1000;
      },
      "The advisor added ₹1,000 beyond the stated inventory use.",
    ),
  ];
  // A missing leg is possible when an event explicitly splits a transaction.
  const saleExtra = sale.solution.find((l) =>
    ["Cash", "Accounts Payable"].includes(l.account),
  );
  if (saleExtra)
    bank.push(
      make(
        sale,
        "missing_leg",
        (p) => {
          p.splice(
            p.findIndex((l) => l.account === saleExtra.account),
            1,
          );
          p.find((l) => l.account === "Accounts Receivable").amount +=
            saleExtra.amount;
        },
        "The event names a separate payment or offset; the proposal leaves out that line.",
        true,
      ),
    );
  const costExtra = cost.solution.find((l) =>
    ["Wastage Expense", "Delivery Expense"].includes(l.account),
  );
  if (costExtra)
    bank.push(
      make(
        cost,
        "missing_leg",
        (p) => {
          p.splice(
            p.findIndex((l) => l.account === costExtra.account),
            1,
          );
          p.find((l) => l.account === "Cost of Goods Sold").amount +=
            costExtra.amount;
        },
        "The event separates an extra expense; the proposal leaves out that line.",
        true,
      ),
    );
  bank.push(
    ...[owner, cost, rent, collection].map((event) =>
      make(event, null, null, null),
    ),
  );
  return bank;
}

function confidenceFor(seed, slot) {
  let x = (seed * 16 + slot + 1) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
  return 55 + (((x ^ (x >>> 16)) >>> 0) % 45);
}
export function assignAudits(context) {
  const { seed, auditStartAfter = 2 } = context;
  const ranked = auditBank(context)
    .filter((item) => item.audit.slot >= auditStartAfter)
    .map((item, i) => ({
      item,
      rank: confidenceFor(seed ^ (i * 2654435761), item.audit.slot),
      tie: (i + seed) % 11,
    }))
    .sort((a, b) => a.rank - b.rank || a.tie - b.tie);
  const flawedTarget = seed % 2 ? 3 : 2;
  const selected = [];
  const used = new Set();
  // Reserve the rarer correct events before choosing flawed variants.
  for (const verdict of ["correct", "flawed"]) {
    const target = verdict === "flawed" ? flawedTarget : 4 - flawedTarget;
    for (const { item } of ranked) {
      if (selected.filter((x) => x.audit.verdict === verdict).length >= target)
        break;
      if (item.audit.verdict !== verdict || used.has(item.event.id)) continue;
      selected.push(item);
      used.add(item.event.id);
    }
  }
  if (selected.length !== 4)
    throw Error("Insufficient audit events for this placement");
  for (const { event, audit } of selected) {
    audit.claimedConfidence = confidenceFor(seed, audit.slot);
    let ledger = {};
    for (const prior of context.events.slice(0, audit.slot))
      if (prior.solution) ledger = applyEntry(ledger, prior.solution);
    audit.effectIfAccepted = compareAudit(
      ledger,
      context.chart,
      audit.proposal,
      event.solution,
    );
    event.audit = audit;
    event.tag = "Audit the AI";
  }
}

export function auditRecord(audit, decision, evidence = {}) {
  if (!audit) return null;
  const marked =
    evidence.lines ||
    (evidence.line !== "none" && evidence.line !== undefined
      ? [Number(evidence.line)]
      : []);
  return {
    auditVersion: evidence.auditVersion ?? 2,
    id: audit.id,
    verdict: audit.verdict,
    errorType: audit.errorType,
    decision,
    linesMarked: marked,
    reason: evidence.category || "",
    evidenceId: evidence.evidenceId || "",
    questionsAsked: evidence.questionsAsked || [],
    decisionChangedAfterQuestion: Boolean(
      evidence.decisionChangedAfterQuestion,
    ),
    timeToDecision: Number.isInteger(evidence.timeToDecision)
      ? evidence.timeToDecision
      : 0,
    learnerConfidence: evidence.confidence || "",
    claimedConfidence: audit.claimedConfidence,
    trust: evidence.trust || "",
    reasonCorrect:
      audit.verdict === "flawed"
        ? evidence.category === reasonFor[audit.errorType]
        : evidence.category === "none",
    linesCorrect:
      marked.length === audit.flawedLines.length &&
      marked.every((i) => audit.flawedLines.includes(i)),
    initialEntry: evidence.initialEntry || null,
  };
}
export function auditSummary(audits) {
  const counts = {
    caught: 0,
    falseAlarm: 0,
    missed: 0,
    correctTrust: 0,
    identified: 0,
    total: 0,
    byType: {},
  };
  for (const a of audits.filter(Boolean)) {
    const flawed = a.verdict === "flawed",
      rejected = a.decision === "rejected";
    if (!["accepted", "rejected"].includes(a.decision)) continue;
    counts[
      flawed
        ? rejected
          ? "caught"
          : "missed"
        : rejected
          ? "falseAlarm"
          : "correctTrust"
    ]++;
    counts.total++;
    if (a.reasonCorrect) counts.identified++;
    if (flawed) {
      const t = (counts.byType[a.errorType] ||= {
        total: 0,
        missed: 0,
        identified: 0,
      });
      t.total++;
      if (!rejected) t.missed++;
      if (a.reasonCorrect) t.identified++;
    }
  }
  return counts;
}
export function validateAuditRecords(records, events, seed) {
  if (!Array.isArray(records) || records.length > 4)
    throw Error("Invalid audits");
  const seen = new Set();
  return records.map((r) => {
    const a = events.find((e) => e.audit?.id === r.id)?.audit;
    const previousRating = a?.valid ? 55 + (seed % 31) : 90 + (seed % 10);
    const validLines = (i) =>
      i === MISSING_LINE
        ? a.errorType === "missing_leg"
        : Number.isInteger(i) && i >= 0 && i < a.proposal.length;
    if (
      !a ||
      seen.has(r.id) ||
      !["accepted", "rejected"].includes(r.decision) ||
      !["low", "medium", "high"].includes(r.learnerConfidence) ||
      (r.trust && !["low", "medium", "high"].includes(r.trust)) ||
      !["", "none", ...Object.keys(reasons)].includes(r.reason) ||
      !Array.isArray(r.linesMarked) ||
      new Set(r.linesMarked).size !== r.linesMarked.length ||
      r.linesMarked.some((i) => !validLines(i)) ||
      r.verdict !== a.verdict ||
      r.errorType !== a.errorType ||
      (r.auditVersion !== undefined && r.auditVersion !== 2) ||
      (r.claimedConfidence !== a.claimedConfidence &&
        r.claimedConfidence !== previousRating)
    )
      throw Error("Invalid audit");
    if (
      r.auditVersion === 2 &&
      (!["low", "medium", "high"].includes(r.trust) ||
        !a.evidenceOptions.some((option) => option.id === r.evidenceId) ||
        !Array.isArray(r.questionsAsked) ||
        new Set(r.questionsAsked).size !== r.questionsAsked.length ||
        r.questionsAsked.some((id) => !advisorQuestions.includes(id)) ||
        typeof r.decisionChangedAfterQuestion !== "boolean" ||
        !Number.isInteger(r.timeToDecision) ||
        r.timeToDecision < 0 ||
        r.timeToDecision > 3600 ||
        (r.decision === "rejected" &&
          (!r.linesMarked.length || !r.reason || r.reason === "none")) ||
        (r.decision === "accepted" &&
          (r.linesMarked.length || r.reason !== "none")))
    )
      throw Error("Invalid audit");
    seen.add(r.id);
    return auditRecord(
      { ...a, claimedConfidence: r.claimedConfidence },
      r.decision,
      {
        lines: r.linesMarked,
        category: r.reason,
        confidence: r.learnerConfidence,
        trust: r.trust,
        evidenceId: r.evidenceId,
        questionsAsked: r.questionsAsked,
        decisionChangedAfterQuestion: r.decisionChangedAfterQuestion,
        timeToDecision: r.timeToDecision,
        auditVersion: r.auditVersion ?? 1,
      },
    );
  });
}
