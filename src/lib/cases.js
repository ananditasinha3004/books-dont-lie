import {
  events as base,
  assessments as questionBank,
  accounts,
} from "../data/scenario.js";
import { applyEntry, buildStatements } from "./accounting.js";
export const version = 2;
export const money = (n) => "₹" + Math.abs(n).toLocaleString("en-IN");
export function seedFor(code, seat) {
  let hash = 0;
  for (const c of code) hash = (hash * 31 + c.charCodeAt(0)) >>> 0;
  return (hash % 1000) * 1000 + Number(seat);
}
export function makeCase(seed = 0) {
  const events = structuredClone(base);
  const [owner, machine, stock, sale, cost, rent, dep, crisis, collection] =
    events;
  const digit = (p, m) => Math.floor(seed / p) % m;
  const capital = 100000 + digit(1, 50) * 500 + digit(50, 20) * 500,
    down = 40000 + digit(50, 20) * 500;
  const depreciation = 5000 + digit(1000, 4) * 500,
    price = depreciation * 24;
  const materials = 25000 + digit(10, 6) * 500,
    used = 18000 + digit(100, 5) * 1000;
  const expense = 18000 + digit(3, 6) * 1000,
    profit = 4000 + digit(13, 9) * 1000;
  const revenue = used + expense + depreciation + profit;
  const cash = capital - down - expense,
    gap = 8000 + digit(7, 5) * 1000;
  const due = cash + gap,
    instalment = due - materials;
  const amounts = [
    [capital, capital],
    [price, down, price - down],
    [materials, materials],
    [revenue, revenue],
    [used, used],
    [expense, expense],
    [depreciation, depreciation],
    [],
    [revenue, revenue],
  ];
  events.forEach((e, i) =>
    e.solution?.forEach((l, j) => (l.amount = amounts[i][j])),
  );
  const company = ["PrintForge", "Clay Studio", "Paper Works"][seed % 3];
  const equipment = ["3D Printer", "Kiln", "Printing Press"][seed % 3];
  const client = ["design studio", "hotel", "bookshop"][seed % 3];
  const chart = structuredClone(accounts);
  chart.find((a) => a.name === "3D Printer").name = equipment;
  machine.solution[0].account = equipment;
  const m = money;
  owner.story =
    "You invest " +
    m(capital) +
    " of your savings in " +
    company +
    ". The money reaches its bank account today.";
  machine.story =
    "You buy a " +
    equipment +
    " for " +
    m(price) +
    ". You pay " +
    m(down) +
    " today and borrow the balance from the bank.";
  machine.prompt = "Record the full equipment cost and both funding sources.";
  machine.commonMistake = "Forgetting the loan that funded the balance.";
  machine.hints = [
    "Use three rows. Subtract the cash paid from the price to find the loan.",
  ];
  stock.story =
    "A supplier delivers materials worth " +
    m(materials) +
    ". Payment is due on Day 32.";
  sale.story =
    "A " +
    client +
    " accepts delivery of your order for " +
    m(revenue) +
    ". The full invoice is due in 30 days.";
  cost.story =
    "You used " +
    used / 500 +
    " packs of material costing ₹500 each for the order you just delivered.";
  rent.story =
    "You pay " + m(expense) + " from the bank for this month’s workshop rent.";
  dep.title = "A month of equipment use";
  dep.story =
    "Allocate the " +
    m(price) +
    " equipment cost evenly over 24 months with no resale value. Record one full month. No money changes hands.";
  dep.hints = [
    "Divide the cost by the useful life. Accumulated Depreciation tracks the cost allocated so far.",
  ];
  crisis.story =
    "Tomorrow you owe the supplier " +
    m(materials) +
    " and the bank " +
    m(instalment) +
    " in loan principal. Your customer still owes " +
    m(revenue) +
    ".";
  crisis.prompt = "Can you cover both bills? Choose your first move.";
  crisis.obligations = [
    { label: "Cash available", amount: cash },
    { label: "Payments due tomorrow", amount: due },
    { label: "Immediate shortfall", amount: gap },
  ];
  const [supplier, bank, both] = crisis.choices;
  supplier.feedback =
    "The supplier keeps shipping. The bank flags a missed payment.";
  bank.feedback =
    "The bank receives its instalment. The supplier pauses deliveries until paid.";
  both.feedback =
    "The customer promises payment on Day 35. Both creditors agree to wait until then.";
  for (const [choice, account, amount] of [
    [supplier, "Accounts Payable", materials],
    [bank, "Bank Loan", instalment],
  ]) {
    choice.payment = [
      { account, side: "debit", amount },
      { account: "Cash", side: "credit", amount },
    ];
    choice.feedback +=
      " On Day 32 the books automatically record " +
      m(amount) +
      " paid. Cash left in the bank is " +
      m(cash - amount) +
      ".";
  }
  collection.story =
    "On Day 35 the " +
    client +
    " pays the outstanding " +
    m(revenue) +
    ". No new work is delivered. Record only the collection, before settling remaining bills.";
  const audit = [sale, stock, dep, cost][digit(1, 4)];
  delete sale.audit;
  sale.tag = "Credit sale";
  sale.prompt = "Record the sale. You will record material costs separately.";
  const proposal = structuredClone(audit.solution);
  const mistake = digit(4, 4);
  let rationale;
  if (mistake === 0) {
    const line = proposal[audit === sale ? 0 : 1];
    line.account = "Cash";
    rationale =
      audit === sale
        ? "Delivery completes the sale, so the invoice should already count as cash."
        : "Recognising this cost means money leaves the bank today.";
  } else if (mistake === 1) {
    proposal.forEach((l) => (l.amount += 1000));
    rationale = "I included a ₹1,000 handling charge in the total.";
  } else if (mistake === 2) {
    proposal.reverse();
    proposal.forEach(
      (l) => (l.side = l.side === "credit" ? "debit" : "credit"),
    );
    rationale = "The two amounts match, so the entry is ready.";
  } else rationale = audit.takeaway;
  audit.audit = { proposal, rationale, valid: mistake === 3 };
  audit.tag = "Audit the AI";

  const second = seed % 2 ? collection : rent;
  const valid = seed % 3 !== 0;
  const alternative = structuredClone(second.solution);
  if (!valid)
    alternative[1].account =
      second === collection ? "Sales Revenue" : "Accounts Payable";
  second.audit = {
    valid,
    proposal: alternative,
    rationale: valid
      ? second.takeaway
      : second === collection
        ? "The deposit must be a new sale because cash increased."
        : "The workshop owner is a supplier, so we still owe this amount.",
  };
  second.tag = "Audit the AI";
  const assessments = structuredClone(questionBank);
  const alternate = [
    [
      "A founder deposits personal savings into the business. How does the balance sheet change?",
      "A workshop uses a bank loan and some savings to buy a kiln. What happens?",
    ],
    [
      "A client signs off on a design and will pay in 10 days. Which asset rises?",
      "A retailer invoices a buyer on delivery. Where does it record the amount still due?",
    ],
    [
      "A bakery collects last week’s invoice in full. What happens to profit today?",
      "A studio receives payment for an invoice recorded last month. What changes?",
    ],
    [
      "The cost of clay in mugs just delivered to a buyer becomes which expense?",
      "A shop delivers goods from its stock. How should it record their cost?",
    ],
    [
      "Can a firm reporting a profit fall short of cash for Friday’s payroll?",
      "A business with positive earnings misses rent while awaiting customers’ payments. Why?",
    ],
  ];
  for (const [i, pair] of alternate.entries())
    if (digit(2 ** i, 2)) {
      assessments.pre[i].prompt = pair[0];
      assessments.post[i].prompt = pair[1];
    }

  for (const [kind, questions] of Object.entries(assessments)) {
    questions.forEach((q, i) => {
      const answer = q.options[q.correct];
      const offset = (seed + i * 3 + (kind === "post" ? 1 : 0)) % 4;
      q.options.push(...q.options.splice(0, offset));
      q.correct = q.options.indexOf(answer);
    });
  }
  return { events, accounts: chart, assessments, company, seed };
}
export function balances(events, chart, decision) {
  let ledger = {};
  return events.map((e) => {
    const lines =
      e.solution || e.choices.find((c) => c.id === decision)?.payment;
    if (lines) ledger = applyEntry(ledger, lines);
    return buildStatements(ledger, chart);
  });
}
