import test from "node:test";
import assert from "node:assert/strict";
import {
  applyEntry,
  buildStatements,
  diagnoseEntry,
  entriesMatch,
} from "../src/lib/accounting.js";
import { accounts, events } from "../src/data/scenario.js";

test("candidate lines match regardless of display order", () => {
  assert.equal(
    entriesMatch([...events[0].solution].reverse(), events[0].solution),
    true,
  );
});

test("complete entry with an unused or invalid row never matches", () => {
  for (const amount of ["", "0", "-1", "1.5", "10000000001"]) {
    const candidate = [
      ...events[0].solution,
      { account: "", side: "", amount },
    ];
    assert.equal(entriesMatch(candidate, events[0].solution), false);
    assert.equal(
      diagnoseEntry(candidate, events[0].solution).code,
      amount === "" ? "incomplete_line" : "invalid_amount",
    );
  }
  assert.equal(
    diagnoseEntry(
      [...events[0].solution, { account: "", side: "", amount: "1" }],
      events[0].solution,
    ).code,
    "incomplete_line",
  );
});

test("unbalanced entry receives a mechanical diagnosis", () => {
  const result = diagnoseEntry(
    [
      { account: "Cash", side: "debit", amount: 100000 },
      { account: "Owner Capital", side: "credit", amount: 90000 },
    ],
    events[0].solution,
  );
  assert.equal(result.code, "unbalanced");
  assert.match(result.message, /Debits are ₹10,000 higher than credits/);
});

test("balanced but conceptually wrong entry is rejected", () => {
  const auditEvent = events.find((event) => event.audit);
  assert.equal(
    entriesMatch(auditEvent.audit.proposal, auditEvent.solution),
    false,
  );
  assert.equal(
    diagnoseEntry(auditEvent.audit.proposal, auditEvent.solution).code,
    "wrong_account",
  );
});

test("missing and extra lines receive distinct diagnoses", () => {
  assert.equal(
    diagnoseEntry([events[1].solution[0]], events[1].solution).code,
    "missing_line",
  );
  assert.equal(
    diagnoseEntry(
      [
        ...events[0].solution,
        { account: "Rent Expense", side: "debit", amount: 10 },
      ],
      events[0].solution,
    ).code,
    "extra_line",
  );
});

test("wrong side and wrong amount receive distinct diagnoses", () => {
  const wrongSide = events[0].solution.map((line) => ({
    ...line,
    side: line.side === "debit" ? "credit" : "debit",
  }));
  assert.equal(diagnoseEntry(wrongSide, events[0].solution).code, "wrong_side");
  assert.equal(
    diagnoseEntry(
      [
        { account: "Cash", side: "debit", amount: 90000 },
        { account: "Owner Capital", side: "credit", amount: 90000 },
      ],
      events[0].solution,
    ).code,
    "wrong_amount",
  );
});

test("posted entries keep the accounting equation balanced", () => {
  let ledger = {};
  for (const event of events.filter((item) => item.solution))
    ledger = applyEntry(ledger, event.solution);
  const statements = buildStatements(ledger, accounts);
  assert.equal(statements.balanced, true);
  assert.equal(statements.assets, statements.liabilities + statements.equity);
  assert.equal(statements.profit, 4000);
  assert.equal(statements.values["Accumulated Depreciation"], 5000);
  assert.equal(statements.assets, 209000);
});

test("cash crisis is real despite positive profit", () => {
  let ledger = {};
  const crisisIndex = events.findIndex((event) => event.id === "cash-crisis");
  for (const event of events
    .slice(0, crisisIndex)
    .filter((item) => item.solution))
    ledger = applyEntry(ledger, event.solution);
  const statements = buildStatements(ledger, accounts);
  assert.equal(statements.profit, 4000);
  assert.equal(statements.values.Cash, 42000);
  assert.equal(
    events[crisisIndex].obligations.find(
      (item) => item.label === "Payments due tomorrow",
    ).amount,
    50000,
  );
});
