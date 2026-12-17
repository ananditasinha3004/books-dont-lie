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
      assert.equal(
        states[8].profit,
        before.profit -
          (events[8].solution.find((l) =>
            ["Bank Fees", "Settlement Discount Expense"].includes(l.account),
          )?.amount || 0),
      );
      assert.equal(states[8].values["Accounts Receivable"], 0);
      assert.ok(
        states[8].values.Cash >=
          events[7].obligations[1].amount - (choice.payment?.[0].amount || 0),
      );
    }
  }
});
test("All template combinations retain balance and a soluble cash crisis", () => {
  for (let n = 0; n < 3 ** 9; n++) {
    let value = n;
    const templates = Array.from({ length: 9 }, () => {
      const v = value % 3;
      value = Math.floor(value / 3);
      return v;
    });
    for (const seed of [0, 1, 2, 17, 4999]) {
      const { events, accounts } = makeCase(seed, templates);
      for (const event of events.filter((e) => e.audit))
        assert.equal(
          entriesMatch(event.audit.proposal, event.solution),
          event.audit.valid,
        );
      for (const choice of events[7].choices) {
        const states = balances(events, accounts, choice.id);
        assert.ok(
          states.every(
            (s) => s.balanced && Object.values(s.values).every((v) => v >= 0),
          ),
          `${n} ${seed} ${choice.id}`,
        );
        assert.ok(
          states[6].profit > 0 &&
            states[6].values.Cash < events[7].obligations[1].amount,
        );
        assert.equal(states[8].values["Accounts Receivable"], 0);
        assert.ok(
          states[8].values.Cash >=
            events[7].obligations[1].amount - (choice.payment?.[0].amount || 0),
        );
      }
    }
  }
});

test("Foundation and Hard assign distinct, balanced cases to classroom seats", () => {
  for (const difficulty of ["guided", "hard"]) {
    const cases = Array.from({ length: 999 }, (_, i) =>
      makeCase(seedFor("TEST", i + 1), null, difficulty),
    );
    assert.equal(new Set(cases.map((c) => c.variants.join(""))).size, 999);
    assert.deepEqual(cases[0], makeCase(seedFor("TEST", 1), null, difficulty));
    for (const scenario of cases) {
      assert.ok(
        scenario.variants
          .slice(0, 7)
          .every((v) => (difficulty === "guided" ? v <= 1 : v >= 1)),
      );
      for (const choice of scenario.events[7].choices) {
        const states = balances(scenario.events, scenario.accounts, choice.id);
        assert.ok(
          states.every(
            (s) => s.balanced && Object.values(s.values).every((n) => n >= 0),
          ),
        );
        assert.ok(states[6].profit > 0);
      }
    }
  }
});
