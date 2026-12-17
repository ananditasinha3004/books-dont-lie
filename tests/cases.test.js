import test from "node:test";
import assert from "node:assert/strict";
import { makeCase, balances, seedFor } from "../src/lib/cases.js";
import { entriesMatch } from "../src/lib/accounting.js";
test("Class seats reproduce distinct cases", () => {
  const seeds = Array.from({ length: 999 }, (_, i) => seedFor("TEST", i + 1));
  assert.equal(new Set(seeds).size, 999);
  assert.deepEqual(makeCase(seeds[0]), makeCase(seedFor("TEST", 1)));
});
test("Variants balance on every branch and audit advice is marked accurately", () => {
  for (let i = 0; i < 2000; i++) {
    const { events, accounts } = makeCase(i * 499);
    const audit = events.find((e) => e.audit);
    assert.equal(
      entriesMatch(audit.audit.proposal, audit.solution),
      audit.audit.valid,
    );
    for (const choice of events[7].choices) {
      const states = balances(events, accounts, choice.id);
      const before = states[6];
      assert.ok(
        states.every(
          (s) => s.balanced && Object.values(s.values).every((n) => n >= 0),
        ),
      );
      assert.ok(before.profit > 0);
      assert.equal(
        before.values.Cash + events[7].obligations[2].amount,
        events[7].obligations[1].amount,
      );
      assert.equal(states[8].profit, before.profit);
      assert.equal(states[8].values["Accounts Receivable"], 0);
    }
  }
});
