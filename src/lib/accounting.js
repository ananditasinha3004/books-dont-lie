export const ACCOUNT_TYPES = {
  asset: { normal: "debit", equation: "assets" },
  liability: { normal: "credit", equation: "liabilities" },
  equity: { normal: "credit", equation: "equity" },
  revenue: { normal: "credit", equation: "equity" },
  expense: { normal: "debit", equation: "equity" },
};

export function normalizeLines(lines) {
  return lines
    .filter((line) => line.account && Number(line.amount) > 0)
    .map((line) => ({
      account: line.account,
      side: line.side,
      amount: Number(line.amount),
    }))
    .sort((a, b) =>
      `${a.account}-${a.side}`.localeCompare(`${b.account}-${b.side}`),
    );
}

export function totalBySide(lines, side) {
  return normalizeLines(lines)
    .filter((line) => line.side === side)
    .reduce((sum, line) => sum + line.amount, 0);
}

export function journalIssue(lines) {
  if (!Array.isArray(lines) || lines.length === 0)
    return { code: "incomplete_line", message: "Enter complete journal rows." };
  for (const [index, line] of lines.entries()) {
    if (
      !line.account &&
      !line.side &&
      (line.amount === "" || line.amount === null || line.amount === undefined)
    )
      return {
        code: "incomplete_line",
        message: `Row ${index + 1} is empty. Complete it or remove the row before posting.`,
      };
    if (
      line.amount === "" ||
      line.amount === null ||
      line.amount === undefined ||
      !Number.isSafeInteger(Number(line.amount)) ||
      Number(line.amount) <= 0 ||
      Number(line.amount) > 1e10
    )
      return {
        code: "invalid_amount",
        message: `Row ${index + 1}: enter a positive whole rupee amount up to ₹10 billion.`,
      };
    if (!line.account || !["debit", "credit"].includes(line.side))
      return {
        code: "incomplete_line",
        message: `Row ${index + 1}: choose an account and a debit or credit side, or remove this row.`,
      };
  }
  return null;
}

export function entriesMatch(candidate, expected) {
  if (journalIssue(candidate)) return false;
  const left = normalizeLines(candidate);
  const right = normalizeLines(expected);
  return (
    left.length === right.length &&
    left.every(
      (line, index) =>
        line.account === right[index].account &&
        line.side === right[index].side &&
        line.amount === right[index].amount,
    )
  );
}

export function diagnoseEntry(candidate, expected) {
  const issue = journalIssue(candidate);
  if (issue) return issue;
  const clean = normalizeLines(candidate);
  if (clean.length < expected.length) {
    return {
      code: "missing_line",
      message: `One more account changed in this event. You have ${clean.length} complete ${clean.length === 1 ? "line" : "lines"}, but this event needs ${expected.length}.`,
    };
  }

  if (clean.length > expected.length) {
    return {
      code: "extra_line",
      message: `One of these lines does not belong. This event changes ${expected.length} accounts, but you entered ${clean.length}.`,
    };
  }

  const debits = totalBySide(clean, "debit");
  const credits = totalBySide(clean, "credit");
  if (debits !== credits) {
    const higherSide = debits > credits ? "Debits" : "Credits";
    return {
      code: "unbalanced",
      message: `${higherSide} are ₹${Math.abs(debits - credits).toLocaleString("en-IN")} higher than ${higherSide === "Debits" ? "credits" : "debits"}. Check the amount or side of each line.`,
    };
  }

  const expectedAccounts = new Set(expected.map((line) => line.account));
  const unexpected = clean.find((line) => !expectedAccounts.has(line.account));
  if (unexpected) {
    const expectedReceivable = expected.some(
      (line) => line.account === "Accounts Receivable",
    );
    const cashInsteadOfReceivable =
      unexpected.account === "Cash" && expectedReceivable;
    return {
      code: "wrong_account",
      message: cashInsteadOfReceivable
        ? "Cash did not change—the customer is still waiting to pay. Which account means “money customers owe you”?"
        : `${unexpected.account} did not change in this event. Think about what actually happened, then choose the account that describes that change.`,
    };
  }

  const duplicate = clean.find(
    (l, i) => clean.findIndex((x) => x.account === l.account) !== i,
  );
  if (duplicate)
    return {
      code: "duplicate",
      message:
        duplicate.account + " appears twice. Which other account changed?",
    };
  const wrongSide = clean.find((line) =>
    expected.some(
      (target) => target.account === line.account && target.side !== line.side,
    ),
  );
  if (wrongSide) {
    const expectedLine = expected.find(
      (line) => line.account === wrongSide.account,
    );
    return {
      code: "wrong_side",
      message: `${wrongSide.account} is the right account, but it should be a ${expectedLine.side}. Decide whether it increased or decreased, then try the other side.`,
    };
  }

  const wrongAmount = clean.find((line) =>
    expected.some(
      (target) =>
        target.account === line.account &&
        target.side === line.side &&
        target.amount !== line.amount,
    ),
  );
  return {
    code: "wrong_amount",
    message: `${wrongAmount?.account ?? "An account"} is on the correct side, but its amount does not match the event card. Check the full amount and any split between cash paid now and money owed later.`,
  };
}

export function applyEntry(ledger, lines) {
  const next = structuredClone(ledger);
  normalizeLines(lines).forEach((line) => {
    next[line.account] ??= { debit: 0, credit: 0 };
    next[line.account][line.side] += line.amount;
  });
  return next;
}

export function accountBalance(ledger, account) {
  const posted = ledger[account.name] ?? { debit: 0, credit: 0 };
  return account.normal === "debit"
    ? posted.debit - posted.credit
    : posted.credit - posted.debit;
}

export function buildStatements(ledger, accounts) {
  const values = Object.fromEntries(
    accounts.map((account) => [account.name, accountBalance(ledger, account)]),
  );
  const assets = accounts
    .filter((a) => a.type === "asset")
    .reduce((sum, a) => sum + (a.contra ? -values[a.name] : values[a.name]), 0);
  const liabilities = accounts
    .filter((a) => a.type === "liability")
    .reduce((sum, a) => sum + values[a.name], 0);
  const contributedEquity = accounts
    .filter((a) => a.type === "equity")
    .reduce((sum, a) => sum + values[a.name], 0);
  const revenue = accounts
    .filter((a) => a.type === "revenue")
    .reduce((sum, a) => sum + values[a.name], 0);
  const expenses = accounts
    .filter((a) => a.type === "expense")
    .reduce((sum, a) => sum + values[a.name], 0);
  const profit = revenue - expenses;
  const equity = contributedEquity + profit;
  return {
    values,
    assets,
    liabilities,
    contributedEquity,
    revenue,
    expenses,
    profit,
    equity,
    balanced: assets === liabilities + equity,
  };
}
