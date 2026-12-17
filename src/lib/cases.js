import {
  events as base,
  assessments as questionBank,
  accounts,
} from "../data/scenario.js";
import { applyEntry, buildStatements } from "./accounting.js";
export const version = 5;
export const money = (n) => "₹" + Math.abs(n).toLocaleString("en-IN");
export function seedFor(code, seat) {
  let hash = 0;
  for (const c of code) hash = (hash * 31 + c.charCodeAt(0)) >>> 0;
  return (hash % 1000) * 1000 + Number(seat);
}
export function makeCase(seed = 0, templates = null, difficulty = "standard") {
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
  const gap = 8000 + digit(7, 5) * 1000;
  const company = ["PrintForge", "Clay Studio", "Paper Works"][seed % 3];
  const equipment = ["3D Printer", "Kiln", "Printing Press"][seed % 3];
  const client = ["design studio", "hotel", "bookshop"][seed % 3];
  const chart = structuredClone(accounts);
  chart.find((a) => a.name === "3D Printer").name = equipment;
  machine.solution[0].account = equipment;
  const m = money;
  // Mixed radix gives each classroom seat a distinct structure. Foundation
  // favours simpler variants; Hard favours compound and advanced variants.
  const bases =
    difficulty === "standard" ? Array(9).fill(3) : [2, 2, 2, 2, 2, 2, 2, 3, 3];
  let place = 1;
  const variants = bases.map((base, i) => {
    const value = Math.floor(seed / place) % base;
    place *= base;
    return (
      templates?.[i] ?? (difficulty === "hard" && i < 7 ? value + 1 : value)
    );
  });
  const [fund, equip, buy, sell, lease, consume, collect, wear, terms] =
    variants;
  const dr = (account, amount) => ({ account, amount, side: "debit" });
  const cr = (account, amount) => ({ account, amount, side: "credit" });
  for (const [name, plain, type] of [
    ["Prepaid Rent", "rent for a future period", "asset"],
    [
      "Settlement Discount Expense",
      "discount allowed on collection",
      "expense",
    ],
    ["Delivery Expense", "cost of delivering the order", "expense"],
    ["Bank Fees", "collection charges", "expense"],
    ["Wastage Expense", "materials lost in production", "expense"],
  ])
    chart.push({ name, plain, type, normal: "debit" });
  function set(e, story, hi, hinglish, ...lines) {
    e.story = story;
    e.hi = hi;
    e.hinglish = hinglish;
    e.solution = lines.filter((l) => l.amount);
    e.prompt = "Record this transaction.";
  }
  const loan = fund === 1 ? 10000 : 0,
    goods = fund === 2 ? 3000 : 0;
  set(
    owner,
    `The owner deposits ${m(capital - loan)} in ${company}.` +
      (loan
        ? " A bank loan adds ₹10,000 cash."
        : goods
          ? " The owner also contributes materials worth ₹3,000."
          : ""),
    `मालिक ने ${m(capital - loan)} जमा किए।` +
      (loan
        ? " बैंक से ₹10,000 का ऋण भी मिला।"
        : goods
          ? " मालिक ने ₹3,000 की सामग्री भी दी।"
          : ""),
    `Owner ne ${m(capital - loan)} jama kiye.` +
      (loan
        ? " Bank se ₹10,000 ka loan bhi mila."
        : goods
          ? " Owner ne ₹3,000 ka stock bhi diya."
          : ""),
    dr("Cash", capital),
    dr("Inventory", goods),
    cr("Owner Capital", capital - loan + goods),
    cr("Bank Loan", loan),
  );
  owner.takeaway =
    "Contributions increase equity. Borrowing creates a liability.";
  const vendor = equip === 1 ? 3000 : 0,
    extra = equip === 2 ? 2000 : 0;
  set(
    machine,
    `Buy a ${equipment} for ${m(price)}. Pay ${m(down)} now` +
      (vendor ? ", leave ₹3,000 payable to the supplier" : "") +
      " and borrow the balance from the bank." +
      (extra
        ? " The bank also deposits ₹2,000 extra loan proceeds in the business account. Record net cash paid."
        : ""),
    `${equipment} की कीमत ${m(price)} है। अभी ${m(down)} दें। ${vendor ? "आपूर्तिकर्ता को ₹3,000 बाद में देने हैं।" : ""} शेष बैंक ऋण है। ${extra ? "बैंक ने ₹2,000 और खाते में डाले। नकद का शुद्ध बदलाव लिखें।" : ""}`,
    `${equipment} ki price ${m(price)} hai. Abhi ${m(down)} do. ${vendor ? "Supplier ko ₹3,000 baad mein dene hain." : ""} Baaki bank loan hai. ${extra ? "Bank ne ₹2,000 extra loan cash diya. Net cash likho." : ""}`,
    dr(equipment, price),
    cr("Cash", down - extra),
    cr("Accounts Payable", vendor),
    cr("Bank Loan", price - down - vendor + extra),
  );
  machine.hints = [
    "Credit each funding source and use the net change in cash.",
  ];
  const part = buy ? 3000 : 0;
  set(
    stock,
    `Receive materials worth ${m(materials)}. ${["The full bill is unpaid.", "Pay ₹3,000 now and owe the rest.", "The bank lends ₹3,000 directly to the supplier on your behalf. You owe the supplier the rest."][buy]}`,
    `${m(materials)} की सामग्री मिली। ${["पूरा बिल बाकी है।", "₹3,000 अभी दिए। शेष उधार है।", "बैंक ने आपके ऋण से ₹3,000 सीधे विक्रेता को दिए। शेष बिल बाकी है।"][buy]}`,
    `${m(materials)} ka stock mila. ${["Poora bill baaki hai.", "₹3,000 cash diye, baaki udhaar.", "Bank ne loan se ₹3,000 supplier ko diye, baaki udhaar."][buy]}`,
    dr("Inventory", materials),
    cr(buy === 1 ? "Cash" : "Bank Loan", part),
    cr("Accounts Payable", materials - part),
  );
  stock.hints = [
    "Separate what you owe the supplier from what the bank financed.",
  ];
  stock.takeaway =
    "Record inventory at full cost and the unpaid supplier balance as a liability.";
  const salePaid = sell === 1 ? 5000 : 0,
    offset = sell === 2 ? 3000 : 0,
    outstanding = revenue - salePaid - offset;
  sale.title = [
    "A sale on credit",
    "Part payment on delivery",
    "A supplier buys from you",
  ][sell];
  set(
    sale,
    `Deliver an order worth ${m(revenue)} to a ${client}. ${["The full invoice is due on Day 35.", "Receive ₹5,000 now. The rest is due on Day 35.", "The buyer also supplies your materials. Cancel ₹3,000 of your payable against the invoice. Collect the rest on Day 35."][sell]}`,
    `${m(revenue)} का माल दिया। ${["पूरा भुगतान दिन 35 पर होगा।", "अभी ₹5,000 मिले। बाकी दिन 35 पर।", "ग्राहक ही विक्रेता है। उसके बकाये से ₹3,000 घटाएँ। बाकी दिन 35 पर मिलेगा।"][sell]}`,
    `${m(revenue)} ka order deliver hua. ${["Payment Day 35 par hai.", "₹5,000 abhi mile, baaki Day 35 par.", "Buyer bhi supplier hai. Bill se ₹3,000 payable adjust karo. Baaki Day 35 par milega."][sell]}`,
    dr("Cash", salePaid),
    dr("Accounts Payable", offset),
    dr("Accounts Receivable", outstanding),
    cr("Sales Revenue", revenue),
  );
  sale.takeaway =
    "Delivery earns the full revenue. Only the unsettled balance is receivable.";
  sale.hints = [
    "Subtract cash and any agreed offset from the invoice to find the receivable.",
  ];
  const prepaid = lease === 2 ? 2000 : 0,
    owed = lease === 1 ? 3000 : 0;
  set(
    rent,
    `This month’s rent is ${m(expense)}. ${["Pay in full.", "Leave ₹3,000 payable and pay the rest.", "Pay in full plus ₹2,000 toward next month."][lease]}`,
    `इस महीने का किराया ${m(expense)} है। ${["पूरा चुकाएँ।", "₹3,000 छोड़कर बाकी चुकाएँ।", "पूरा और अगले महीने के ₹2,000 अग्रिम दें।"][lease]}`,
    `Rent ${m(expense)} hai. ${["Poora pay karo.", "₹3,000 chhod kar baaki pay karo.", "Poora aur next month ka ₹2,000 advance do."][lease]}`,
    dr("Rent Expense", expense),
    dr("Prepaid Rent", prepaid),
    cr("Cash", expense + prepaid - owed),
    cr("Accounts Payable", owed),
  );
  rent.takeaway =
    "Only this month’s rent reduces profit. Advance rent is an asset.";
  rent.hints = ["Split current rent from any prepayment or unpaid amount."];
  set(
    cost,
    `Remove ${used / 500} packs at ₹500 each from inventory. ${["All went into the delivered order.", "₹1,000 was abnormal waste. Charge it separately and use the rest for the order.", "₹1,000 was shipping material. Charge delivery separately and use the rest for the order."][consume]}`,
    `भंडार से ${used / 500} पैकेट ₹500 प्रति पैकेट निकले। ${["सभी ऑर्डर में लगे।", "₹1,000 की असामान्य बर्बादी अलग दर्ज करें। शेष ऑर्डर में लगा।", "₹1,000 की डिलीवरी सामग्री अलग दर्ज करें। शेष ऑर्डर में लगा।"][consume]}`,
    `${used / 500} packs ₹500 each nikle. ${["Sab order mein lage.", "₹1,000 abnormal waste alag likho, baaki order mein.", "₹1,000 delivery material alag likho, baaki order mein."][consume]}`,
    dr("Cost of Goods Sold", used - (consume ? 1000 : 0)),
    dr(
      consume === 1 ? "Wastage Expense" : "Delivery Expense",
      consume ? 1000 : 0,
    ),
    cr("Inventory", used),
  );
  const basis = [
    `Cost ${m(price)}, zero residual value, 24 months. Record one month straight-line.`,
    `Cost ${m(price)}, residual value ${m(depreciation * 4)}, life 20 months. Record one month straight-line.`,
    `Cost ${m(price)}, zero residual value, lifetime output 2,400 units. Record depreciation for 100 units using units of production.`,
  ];
  set(
    dep,
    basis[wear],
    `लागत ${m(price)}। ${wear === 2 ? "कुल 2,400 में से 100 इकाइयों का मूल्यह्रास निकालें।" : `अवशेष ${m(wear ? 4 * depreciation : 0)} घटाकर ${wear ? 20 : 24} महीनों में बराबर बाँटें। एक महीना दर्ज करें।`}`,
    `Cost ${m(price)}. ${wear === 2 ? "2,400 units mein se 100 ka depreciation nikalo." : `Residual ${m(wear ? 4 * depreciation : 0)} minus karke ${wear ? 20 : 24} months mein divide karo. Ek month likho.`}`,
    dr("Depreciation Expense", depreciation),
    cr("Accumulated Depreciation", depreciation),
  );
  dep.hints = [
    wear === 2
      ? "Multiply depreciable cost by units used divided by lifetime units."
      : "Subtract residual value before dividing by useful life.",
  ];
  const fee = collect ? 1000 : 0;
  set(
    collection,
    `On Day 35 the customer settles ${m(outstanding)}. ${["Receive the full amount.", "Allow a ₹1,000 settlement discount and receive the rest.", "The bank deducts a ₹1,000 collection fee before crediting your account."][collect]}`,
    `दिन 35 पर ${m(outstanding)} का बिल चुका। ${["पूरी रकम मिली।", "₹1,000 की छूट के बाद बाकी मिला।", "बैंक ने ₹1,000 शुल्क काटकर बाकी जमा किया।"][collect]}`,
    `Day 35 par ${m(outstanding)} ka bill settle hua. ${["Poora cash mila.", "₹1,000 discount ke baad baaki mila.", "Bank ne ₹1,000 fee kaat kar baaki diya."][collect]}`,
    dr("Cash", outstanding - fee),
    dr(collect === 1 ? "Settlement Discount Expense" : "Bank Fees", fee),
    cr("Accounts Receivable", outstanding),
  );
  collection.takeaway =
    "Clear the full invoice. Only a discount or fee changes profit today.";
  collection.hints = ["Compare the cleared invoice with the net deposit."];
  for (const e of [owner, stock, sale, rent, collection])
    e.commonMistake = e.takeaway;
  let beforeLedger = {};
  for (const e of events.slice(0, 7))
    beforeLedger = applyEntry(beforeLedger, e.solution);
  const before = buildStatements(beforeLedger, chart);
  const available = before.values.Cash;
  const payable = before.values["Accounts Payable"];
  const bankDue = Math.min(
    before.values["Bank Loan"],
    available + gap + terms * 500 - payable,
  );
  crisis.story = `Tomorrow ${m(payable)} is due to suppliers and the landlord, and ${m(bankDue)} in bank principal. The customer owes ${m(outstanding)}.`;
  crisis.prompt = "Can you cover both bills? Choose your first move.";
  crisis.obligations = [
    { label: "Cash available", amount: available },
    { label: "Payments due tomorrow", amount: payable + bankDue },
    { label: "Immediate shortfall", amount: payable + bankDue - available },
  ];
  crisis.choices[0].title = "Pay trade creditors only";
  crisis.choices[0].text =
    "Pay suppliers and any rent payable; delay the bank.";
  for (const [choice, account, amount] of [
    [crisis.choices[0], "Accounts Payable", payable],
    [crisis.choices[1], "Bank Loan", bankDue],
  ]) {
    choice.payment = [dr(account, amount), cr("Cash", amount)];
    choice.feedback = `Pay ${m(amount)} on Day 32, leaving ${m(available - amount)} cash. The other creditor must wait; communicate before missing payment.`;
  }
  crisis.hi = `कल व्यापारिक बकाया ${m(payable)} और बैंक किस्त ${m(bankDue)} देनी है। ग्राहक से ${m(outstanding)} मिलने हैं। पहले किसे भुगतान करेंगे?`;
  crisis.hinglish = `Kal creditors ko ${m(payable)} aur bank ko ${m(bankDue)} dene hain. Customer se ${m(outstanding)} milne hain. Pehle kise pay karoge?`;
  const deal = crisis.choices[2],
    deposit = terms * 2000;
  deal.title = [
    "Negotiate both extensions",
    "Secure a supplier extension",
    "Reschedule the bank instalment",
  ][terms];
  deal.text = terms
    ? `Pay ${m(deposit)} to the ${terms === 1 ? "supplier" : "bank"} now. Agree with both creditors to defer the remaining bills to Day 35.`
    : "Agree with both creditors to defer payments until collection on Day 35.";
  if (terms)
    deal.payment = [
      dr(terms === 1 ? "Accounts Payable" : "Bank Loan", deposit),
      cr("Cash", deposit),
    ];
  deal.feedback =
    "Both creditors accept the arrangement. The Day 35 collection covers the remaining bills.";
  // Rent and the equipment purchase are independent of inventory and delivery.
  // Keep funding first, inventory before sale/cost, depreciation after equipment,
  // and the crisis before collection. Only swap independent early events.
  if (seed % 2) [events[1], events[2]] = [events[2], events[1]];
  if (seed % 3) {
    events.splice(5, 1);
    events.splice(3, 0, rent);
  }
  events.slice(0, 7).forEach((e, i) => {
    e.day = [1, 3, 6, 10, 12, 20, 30][i];
  });
  const audit = [sale, stock, dep, cost][digit(1, 4)];
  delete sale.audit;
  sale.tag = "Credit sale";
  sale.prompt = "Record the sale. You will record material costs separately.";
  const proposal = structuredClone(audit.solution);
  const mistake = digit(4, 5);
  let rationale;
  if (mistake === 0 || mistake === 4) {
    const line =
      proposal.find((l) => l.account === "Accounts Receivable") ||
      proposal.find((l) => l.side === "debit") ||
      proposal[0];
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
  if (mistake === 4) rationale = audit.takeaway;
  audit.audit = {
    proposal,
    rationale,
    valid: mistake === 3,
    wrongLines: proposal.flatMap((line, i) =>
      audit.solution.some(
        (correct) =>
          correct.account === line.account &&
          correct.side === line.side &&
          correct.amount === line.amount,
      )
        ? []
        : [i],
    ),
  };
  audit.tag = "Audit the AI";

  const second = seed % 2 ? collection : rent;
  const valid = seed % 3 !== 0;
  const alternative = structuredClone(second.solution);
  if (!valid)
    alternative[alternative.length - 1].account =
      second === collection ? "Sales Revenue" : "Bank Loan";
  second.audit = {
    valid,
    wrongLines: alternative.flatMap((line, i) =>
      second.solution.some(
        (correct) =>
          correct.account === line.account &&
          correct.side === line.side &&
          correct.amount === line.amount,
      )
        ? []
        : [i],
    ),
    proposal: alternative,
    rationale: valid
      ? second.takeaway
      : second === collection
        ? "The deposit must be a new sale because cash increased."
        : "I treated the rent settlement as bank financing.",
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
  return { events, accounts: chart, assessments, company, seed, variants };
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
