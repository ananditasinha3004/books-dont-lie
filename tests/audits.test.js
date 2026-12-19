import test from "node:test";
import assert from "node:assert/strict";
import { makeCase } from "../src/lib/cases.js";
import { entriesMatch, totalBySide } from "../src/lib/accounting.js";
import {
  auditStartFlag,
  auditStartFromFlags,
} from "../src/lib/audit-placement.js";
import {
  auditRecord,
  auditSummary,
  auditBank,
  validateAuditRecords,
  reasonFor,
  MISSING_LINE,
  evidenceOptions,
} from "../src/lib/audits.js";
test("5000 seeded cases have deterministic mixed verdicts, matching lines and seeded amounts", () => {
  const types = new Set(),
    correctSlots = new Set();
  const ratings = { correct: new Set(), flawed: new Set() };
  let higherCorrect = 0;
  for (let i = 0; i < 5000; i++) {
    const seed = (i * 7919) % 1000000;
    const c = makeCase(seed),
      d = makeCase(seed);
    assert.deepEqual(c, d);
    const audits = c.events.filter((e) => e.audit);
    const eventFor = (id) => c.events.find((e) => e.id === id);
    for (const { event, audit } of auditBank({
      events: c.events,
      owner: eventFor("founding"),
      sale: eventFor("credit-sale"),
      dep: eventFor("depreciation"),
      machine: eventFor("printer"),
      stock: eventFor("inventory"),
      cost: eventFor("cogs"),
      rent: eventFor("rent"),
      collection: eventFor("collection"),
    })) {
      assert.ok(audit.rationale.includes(evidenceOptions(event)[0].text));
      assert.ok(audit.rationale.includes("₹"));
      assert.equal(entriesMatch(audit.proposal, event.solution), audit.valid);
    }
    assert.equal(audits.length, 4);
    assert.ok(audits[0].audit.slot >= 2);
    assert.equal(audits.filter((e) => e.audit.valid).length, seed % 2 ? 1 : 2);
    if (
      audits.find((e) => e.audit.valid).audit.claimedConfidence >
      audits.find((e) => !e.audit.valid).audit.claimedConfidence
    )
      higherCorrect++;
    assert.equal(new Set(audits.map((e) => e.id)).size, 4);
    for (const e of audits) {
      const a = e.audit;
      ratings[a.verdict].add(a.claimedConfidence);
      assert.equal(entriesMatch(a.proposal, e.solution), a.valid);
      assert.deepEqual(a.flawedLines, [
        ...a.proposal.flatMap((l, j) =>
          e.solution.some(
            (t) =>
              t.account === l.account &&
              t.side === l.side &&
              t.amount === l.amount,
          )
            ? []
            : [j],
        ),
        ...(a.errorType === "missing_leg" ? [MISSING_LINE] : []),
      ]);
      assert.ok(a.rationale.includes(e.story.match(/[^.!?]+[.!?]?/)[0].trim()));
      assert.ok(a.rationale.includes("₹"));
      assert.deepEqual(a.evidenceOptions, evidenceOptions(e));
      assert.equal(
        totalBySide(a.proposal, "debit"),
        totalBySide(a.proposal, "credit"),
      );
      if (a.valid) correctSlots.add(a.slot);
      else types.add(a.errorType);
      assert.equal(a.effectIfAccepted.ai.balanced, true);
    }
  }
  assert.ok(types.has("missing_leg"));
  assert.ok(types.size >= 6);
  for (const values of Object.values(ratings))
    assert.deepEqual(
      values,
      new Set(Array.from({ length: 45 }, (_, i) => 55 + i)),
    );
  assert.ok(higherCorrect > 0, String(higherCorrect));
  assert.ok(correctSlots.size >= 3);
});
test("audit outcomes, rates and server validation derive correctness", () => {
  const cases = [makeCase(0), makeCase(1)];
  const records = [];
  for (const [i, c] of cases.entries())
    for (const e of c.events.filter((e) => e.audit)) {
      const a = e.audit;
      const decision = i === 0 ? "rejected" : "accepted";
      const r = auditRecord(a, decision, {
        lines:
          decision === "rejected"
            ? a.flawedLines.length
              ? a.flawedLines
              : [0]
            : [],
        category:
          decision === "rejected"
            ? a.valid
              ? "wrong_account"
              : reasonFor[a.errorType]
            : "none",
        confidence: "high",
        trust: "medium",
        evidenceId: a.evidenceOptions[0].id,
        questionsAsked: ["support"],
        timeToDecision: 15,
      });
      records.push(r);
      assert.deepEqual(validateAuditRecords([r], c.events), [r]);
      assert.throws(() =>
        validateAuditRecords([{ ...r, linesMarked: [99] }], c.events),
      );
      assert.throws(() =>
        validateAuditRecords([{ ...r, claimedConfidence: 1000 }], c.events),
      );
      assert.throws(() =>
        validateAuditRecords([{ ...r, evidenceId: "made-up" }], c.events),
      );
      assert.throws(() => validateAuditRecords([r, r], c.events));
    }
  const s = auditSummary(records);
  assert.equal(s.total, 8);
  assert.equal(s.caught + s.falseAlarm, 4);
  assert.equal(s.missed + s.correctTrust, 4);
  assert.ok(s.identified > 0);
});

test("missing leg can be marked and placement flags preserve old rooms", () => {
  assert.equal(auditStartFromFlags(0), 2);
  for (const n of [0, 1, 2])
    assert.equal(auditStartFromFlags(auditStartFlag(n) | 8), n);
  const event = Array.from({ length: 100 }, (_, seed) => makeCase(seed))
    .flatMap((c) => c.events)
    .find((e) => e.audit?.errorType === "missing_leg");
  assert.ok(event);
  assert.ok(event.audit.flawedLines.includes(MISSING_LINE));
  const record = auditRecord(event.audit, "rejected", {
    lines: event.audit.flawedLines,
    category: "missing_line",
    trust: "low",
    evidenceId: "fact-0",
    questionsAsked: ["support"],
    confidence: "high",
    timeToDecision: 25,
  });
  assert.equal(record.linesCorrect, true);
  assert.equal(record.reasonCorrect, true);
  assert.throws(() =>
    validateAuditRecords([{ ...record, linesMarked: ["invented"] }], [event]),
  );
});
