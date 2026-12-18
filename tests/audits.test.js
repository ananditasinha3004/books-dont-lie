import test from "node:test";
import assert from "node:assert/strict";
import { makeCase } from "../src/lib/cases.js";
import { entriesMatch, totalBySide } from "../src/lib/accounting.js";
import {
  auditRecord,
  auditSummary,
  validateAuditRecords,
  reasonFor,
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
    assert.equal(audits.length, 2);
    assert.equal(audits.filter((e) => e.audit.valid).length, 1);
    if (
      audits.find((e) => e.audit.valid).audit.claimedConfidence >
      audits.find((e) => !e.audit.valid).audit.claimedConfidence
    )
      higherCorrect++;
    assert.equal(
      new Set(
        audits.filter((e) => !e.audit.valid).map((e) => e.audit.errorType),
      ).size,
      1,
    );
    for (const e of audits) {
      const a = e.audit;
      ratings[a.verdict].add(a.claimedConfidence);
      assert.equal(entriesMatch(a.proposal, e.solution), a.valid);
      assert.deepEqual(
        a.flawedLines,
        a.proposal.flatMap((l, j) =>
          e.solution.some(
            (t) =>
              t.account === l.account &&
              t.side === l.side &&
              t.amount === l.amount,
          )
            ? []
            : [j],
        ),
      );
      assert.equal(
        totalBySide(a.proposal, "debit"),
        totalBySide(a.proposal, "credit"),
      );
      a.proposal.forEach((l, j) =>
        assert.equal(
          l.amount,
          e.solution[j].amount * (a.errorType === "timing" ? 12 : 1),
        ),
      );
      if (a.valid) correctSlots.add(a.slot);
      else types.add(a.errorType);
      assert.equal(a.effectIfAccepted.ai.balanced, true);
    }
  }
  assert.equal(types.size, 5);
  for (const values of Object.values(ratings))
    assert.deepEqual(
      values,
      new Set(Array.from({ length: 45 }, (_, i) => 55 + i)),
    );
  assert.ok(
    higherCorrect > 2200 && higherCorrect < 2700,
    String(higherCorrect),
  );
  assert.ok(correctSlots.size >= 3);
});
test("audit outcomes, rates and server validation derive correctness", () => {
  const cases = [makeCase(0), makeCase(1)];
  const records = [];
  for (const [i, c] of cases.entries())
    for (const e of c.events.filter((e) => e.audit)) {
      const a = e.audit;
      const r = auditRecord(a, i === 0 ? "rejected" : "accepted", {
        lines: a.flawedLines,
        category: a.valid ? "none" : reasonFor[a.errorType],
        confidence: "high",
      });
      records.push(r);
      assert.deepEqual(validateAuditRecords([r], c.events), [r]);
      assert.throws(() =>
        validateAuditRecords([{ ...r, linesMarked: [99] }], c.events),
      );
      assert.throws(() =>
        validateAuditRecords([{ ...r, claimedConfidence: 1000 }], c.events),
      );
      assert.throws(() => validateAuditRecords([r, r], c.events));
    }
  const s = auditSummary(records);
  assert.equal(s.caught, 1);
  assert.equal(s.missed, 1);
  assert.equal(s.falseAlarm, 1);
  assert.equal(s.correctTrust, 1);
  assert.equal(s.identified, 4);
  assert.equal(s.byType.wrong_account.total, 1);
});
