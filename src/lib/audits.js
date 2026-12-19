import { applyEntry, buildStatements } from "./accounting.js";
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
  invented_fact: "invented_fact",
  timing: "wrong_amount",
};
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
export function auditBank({
  events,
  chart,
  owner,
  sale,
  dep,
  machine,
  stock,
  cost,
  rent,
  collection,
}) {
  const make = (event, errorType, change, rationale, explanation) => {
    const proposal = structuredClone(event.solution);
    change?.(proposal);
    const flawedLines = proposal.flatMap((l, i) =>
      event.solution.some(
        (c) =>
          c.account === l.account && c.side === l.side && c.amount === l.amount,
      )
        ? []
        : [i],
    );
    return {
      event,
      audit: {
        id: `${event.id}-${errorType || "correct"}`,
        slot: events.indexOf(event),
        verdict: errorType ? "flawed" : "correct",
        errorType,
        proposal,
        flawedLines,
        rationale,
        explanation,
        valid: !errorType,
        wrongLines: flawedLines,
      },
    };
  };
  return [
    make(
      sale,
      "wrong_account",
      (p) => {
        p.find((l) => l.account === "Accounts Receivable").account = "Cash";
      },
      "Delivery is complete, so I have treated the outstanding invoice as cash already earned.",
      "Earning revenue does not mean receiving cash. The unpaid invoice belongs in Accounts Receivable, which means money owed by the customer.",
    ),
    make(
      dep,
      "wrong_side",
      (p) =>
        p.forEach((l) => (l.side = l.side === "debit" ? "credit" : "debit")),
      "The equipment has lost value, so I credited its expense and debited accumulated depreciation. The totals agree.",
      "Depreciation Expense increases with a debit. Accumulated Depreciation increases with a credit and reduces the equipment’s value. Reversing them increases profit incorrectly.",
    ),
    make(
      machine,
      "wrong_treatment",
      (p) => {
        p[0].account = "Equipment Expense";
      },
      "Payment has bought equipment today, so its full price belongs in this month’s expenses.",
      "Equipment supports future periods. Record it as an asset now; charge its use gradually through depreciation.",
    ),
    make(
      stock,
      "invented_fact",
      (p) => {
        p.find((l) => l.account === "Accounts Payable").account = "Cash";
      },
      "An advance payment already covered the supplier balance, so I have treated that balance as a cash payment.",
      "The event never mentions that advance payment. Record the unpaid supplier amount as Accounts Payable; do not invent a cash payment.",
    ),
    make(
      dep,
      "timing",
      (p) => p.forEach((l) => (l.amount *= 12)),
      "I have charged twelve months of equipment use together to finish the period’s accounting now.",
      "This event asks for one month of use. Charging twelve months now overstates expense and understates profit and equipment value.",
    ),
    ...[owner, cost, rent, collection].map((e) =>
      make(
        e,
        null,
        null,
        e.takeaway,
        "The accounts, sides and amounts match the event. " + e.takeaway,
      ),
    ),
  ];
}
// Mix the case seed and event position so neighbouring seats get different
// draws from the same distribution, independent of the advisor's verdict.
function confidenceFor(seed, slot) {
  let x = (seed * 16 + slot + 1) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
  return 55 + (((x ^ (x >>> 16)) >>> 0) % 45);
}
export function assignAudits(context) {
  const bank = auditBank(context);
  const { seed } = context;
  // Rotate the whole bank, then take distinct events. Adjacent seats see
  // different mixes and positions, with no one-for-one verdict clue.
  const ranked = bank.map((item, i) => ({
    item,
    rank: confidenceFor(seed ^ (i * 2654435761), item.audit.slot),
    tie: (i + seed) % bank.length,
  })).sort((a, b) => a.rank - b.rank || a.tie - b.tie);
  const flawedTarget = seed % 2 ? 3 : 2;
  const selected = [];
  const used = new Set();
  for (const verdict of ["flawed", "correct"]) {
    const target = verdict === "flawed" ? flawedTarget : 4 - flawedTarget;
    for (const { item } of ranked) {
      if (selected.filter((x) => x.audit.verdict === verdict).length >= target) break;
      if (item.audit.verdict !== verdict || used.has(item.event.id)) continue;
      selected.push(item);
      used.add(item.event.id);
    }
  }
  for (const { event, audit } of selected) {
    audit.claimedConfidence = confidenceFor(context.seed, audit.slot);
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
    id: audit.id,
    verdict: audit.verdict,
    errorType: audit.errorType,
    decision,
    linesMarked: marked,
    reason: evidence.category || "",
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
    // An unfinished attempt may contain a rating shown before the update.
    const previousRating = a?.valid ? 55 + (seed % 31) : 90 + (seed % 10);
    if (
      !a ||
      seen.has(r.id) ||
      !["accepted", "rejected"].includes(r.decision) ||
      !["low", "medium", "high"].includes(r.learnerConfidence) ||
      (r.trust && !["low", "medium", "high"].includes(r.trust)) ||
      !["none", ...Object.keys(reasons)].includes(r.reason) ||
      !Array.isArray(r.linesMarked) ||
      new Set(r.linesMarked).size !== r.linesMarked.length ||
      r.linesMarked.some(
        (i) => !Number.isInteger(i) || i < 0 || i >= a.proposal.length,
      ) ||
      r.verdict !== a.verdict ||
      r.errorType !== a.errorType ||
      (r.claimedConfidence !== a.claimedConfidence &&
        r.claimedConfidence !== previousRating)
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
      },
    );
  });
}
