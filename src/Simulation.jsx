import { useState } from "react";
import { money, blankLine } from "./shared";
import { balances } from "./lib/cases";
import { applyEntry, buildStatements, normalizeLines } from "./lib/accounting";
function Delta({ value }) {
  return value ? (
    <span className="delta" key={value}>
      {value > 0 ? "+" : ""}
      {money(value)}
    </span>
  ) : null;
}
export function Term({ account }) {
  const [open, setOpen] = useState(false);
  return (
    <span
      className={`term ${open ? "open" : ""}`}
      role="button"
      tabIndex={0}
      aria-expanded={open}
      aria-describedby={"gloss-" + account.name.replaceAll(" ", "-")}
      onClick={() => setOpen((current) => !current)}
      onKeyDown={(event) => {
        if (["Enter", " "].includes(event.key)) {
          event.preventDefault();
          setOpen((current) => !current);
        }
        if (event.key === "Escape") setOpen(false);
      }}
      onBlur={() => setOpen(false)}
    >
      {account.name}
      <span role="tooltip" id={"gloss-" + account.name.replaceAll(" ", "-")}>
        {account.contra
          ? "A contra-asset offsets an asset. Accumulated depreciation is all depreciation recorded so far. It reduces equipment’s carrying value."
          : account.plain}
      </span>
    </span>
  );
}
export function EquationBar({ statements, before }) {
  return (
    <section className={`equation-bar ${statements.balanced ? "" : "broken"}`}>
      <div className="equation-label">
        <span className="pulse" /> LIVE EQUATION
      </div>
      <div className="equation-values">
        <div>
          <small>ASSETS</small>
          <strong>
            {money(statements.assets)}
            <Delta value={statements.assets - before?.assets} />
          </strong>
        </div>
        <b>=</b>
        <div>
          <small>LIABILITIES</small>
          <strong>
            {money(statements.liabilities)}
            <Delta value={statements.liabilities - before?.liabilities} />
          </strong>
        </div>
        <b>+</b>
        <div>
          <small>TOTAL EQUITY</small>
          <strong>
            {money(statements.equity)}
            <Delta value={statements.equity - before?.equity} />
          </strong>
        </div>
      </div>
      <span className="balance-status">
        {statements.balanced ? "BALANCED" : "CHECK BOOKS"}
      </span>
    </section>
  );
}

export function Sandbox({ accounts, close }) {
  const [history, save] = useState([]),
    [lines, setLines] = useState([blankLine(), blankLine()]),
    [activeTab, setActiveTab] = useState("statements"),
    [message, M] = useState("");
  const ledger = history.at(-1)?.ledger || {},
    statements = buildStatements(ledger, accounts),
    before = history.length
      ? buildStatements(history.at(-2)?.ledger || {}, accounts)
      : null;
  function post() {
    const entry = normalizeLines(lines);
    if (
      entry.length !== lines.length ||
      entry.some((l) => !Number.isSafeInteger(l.amount) || l.amount > 1e10) ||
      new Set(entry.map((l) => l.account)).size !== entry.length
    )
      return M(
        "Choose a different account on each row and enter positive whole rupees up to ₹10 billion.",
      );
    const next = applyEntry(ledger, entry);
    if (!buildStatements(next, accounts).balanced)
      return M("Debits and credits must match.");
    save([...history, { entry, ledger: next }]);
    setLines([blankLine(), blankLine()]);
    M("Books updated. Balance checks do not verify business meaning.");
  }
  return (
    <div className="app-shell">
      <EquationBar {...{ statements, before }} />
      <main className="workspace">
        <section className="event-panel">
          <button onClick={close}>Back home</button>
          <h1>Free practice sandbox</h1>
          <p>
            Try a deposit. Debit Cash and credit Owner Capital by the same
            amount. Your sandbox lasts until you leave.
          </p>
          <JournalBuilder
            free
            {...{ lines, setLines, accounts }}
            onCheck={post}
          />
          <p role="status">{message}</p>
          <button
            className="undo"
            disabled={!history.length}
            onClick={() => {
              save(history.slice(0, -1));
              M("Last posting removed.");
            }}
          >
            Undo posting
          </button>
          {history.map(({ entry }, i) => (
            <p key={i}>
              {i + 1}.{" "}
              {entry
                .map((l) => l.side + " " + l.account + " " + money(l.amount))
                .join(" · ")}
            </p>
          ))}
        </section>
        <StatementPanel
          {...{ accounts, ledger, statements, before, activeTab, setActiveTab }}
        />
      </main>
    </div>
  );
}
export function JournalBuilder({
  accounts,
  lines,
  setLines,
  onCheck,
  disabled,
  t = (en) => en,
  free = false,
  draft = false,
  difficulty = "standard",
}) {
  const [prediction, predict] = useState({});
  const update = (index, field, value) =>
    setLines(
      lines.map((line, i) =>
        i === index ? { ...line, [field]: value } : line,
      ),
    );
  const debitTotal = normalizeLines(lines)
    .filter((l) => l.side === "debit")
    .reduce((s, l) => s + l.amount, 0);
  const creditTotal = normalizeLines(lines)
    .filter((l) => l.side === "credit")
    .reduce((s, l) => s + l.amount, 0);
  return (
    <div className="journal-builder">
      {!free && (
        <fieldset className="prediction">
          <legend>
            {t(
              "Predict the effect before checking",
              "पहले असर का अनुमान लगाएँ",
              "Pehle effect predict karo",
            )}
          </legend>
          {["assets", "liabilities", "equity"].map((key) => (
            <label key={key}>
              {key}
              <select
                aria-label={`Predict ${key}`}
                value={prediction[key] || ""}
                disabled={disabled}
                onChange={(e) =>
                  predict({ ...prediction, [key]: e.target.value })
                }
              >
                <option value="">Choose…</option>
                <option value="increase">
                  {t("increase", "बढ़ेगा", "badhega")}
                </option>
                <option value="decrease">
                  {t("decrease", "घटेगा", "ghatega")}
                </option>
                <option value="unchanged">
                  {t("unchanged", "वही रहेगा", "same rahega")}
                </option>
              </select>
            </label>
          ))}
        </fieldset>
      )}
      <div className="journal-head">
        <span>ACCOUNT AFFECTED</span>
        <span>SIDE</span>
        <span>AMOUNT (₹)</span>
        <span />
      </div>
      {lines.map((line, index) => (
        <div className="journal-row" key={line.id}>
          <select
            aria-label={`Account row ${index + 1}`}
            value={line.account}
            disabled={disabled}
            onChange={(e) => update(index, "account", e.target.value)}
          >
            <option value="">Choose an account…</option>
            {accounts.map((account) => (
              <option key={account.name} value={account.name}>
                {account.name}
                {difficulty === "hard" ? "" : ` (${account.plain})`}
              </option>
            ))}
          </select>
          <fieldset
            className="side-toggle"
            aria-label={`Side row ${index + 1}`}
          >
            {["debit", "credit"].map((side) => (
              <label key={side} className={line.side === side ? "active" : ""}>
                <input
                  type="radio"
                  name={`side-${line.id}`}
                  checked={line.side === side}
                  disabled={disabled}
                  onChange={() => update(index, "side", side)}
                />
                {side === "debit" ? "DR" : "CR"}
              </label>
            ))}
          </fieldset>
          <input
            aria-label={`Amount row ${index + 1}`}
            type="number"
            min="0"
            placeholder="0"
            value={line.amount}
            disabled={disabled}
            onChange={(e) => update(index, "amount", e.target.value)}
          />
          <button
            className="remove-row"
            aria-label="Remove row"
            disabled={disabled || lines.length <= 2}
            onClick={() => setLines(lines.filter((_, i) => i !== index))}
          >
            ×
          </button>
        </div>
      ))}
      <div className="journal-actions">
        <button
          className="add-row"
          disabled={disabled || lines.length >= 4}
          onClick={() => setLines([...lines, blankLine()])}
        >
          ＋ Add another affected account
        </button>
        <div
          className={`entry-totals ${debitTotal === creditTotal && debitTotal > 0 ? "even" : ""}`}
        >
          <span>DR {money(debitTotal)}</span>
          <span>CR {money(creditTotal)}</span>
        </div>
        <button
          hidden={draft}
          className="check-btn"
          disabled={
            disabled ||
            (!free && Object.keys(prediction).length < 3) ||
            Object.values(prediction).some((x) => !x)
          }
          onClick={() => onCheck(prediction)}
        >
          {free
            ? "Post entry"
            : t("Check entry", "प्रविष्टि जाँचें", "Entry check karo")}{" "}
          <span>↵</span>
        </button>
      </div>
    </div>
  );
}

export function DecisionCard({
  event,
  selected,
  onSelect,
  scenario,
  statements,
  eventLog = [],
}) {
  const [trace, setTrace] = useState("");
  const choice = event.choices.find((item) => item.id === selected);
  const outcomes = event.choices.map((c) =>
    balances(scenario.events, scenario.accounts, c.id),
  );
  const bankCash = outcomes[0][6].values.Cash;
  const booksCash = statements.values.Cash;
  const difference = booksCash - bankCash;
  const cashEffect = (lines) =>
    lines
      .filter((line) => line.account === "Cash")
      .reduce(
        (sum, line) =>
          sum + (line.side === "debit" ? line.amount : -line.amount),
        0,
      );
  const cashCauses = scenario.events
    .filter(
      (entry) =>
        entry.audit &&
        eventLog.some(
          (log) => log.eventId === entry.id && log.postedProposal,
        ) &&
        cashEffect(entry.audit.proposal) !== cashEffect(entry.solution),
    )
    .map((entry) => entry.id);
  return (
    <div className="decision-wrap">
      <div className="reconciliation">
        <h3>Month-end bank reconciliation</h3>
        <p>
          Bank statement cash: {money(bankCash)} · Your books:{" "}
          {money(booksCash)} · Difference: {money(difference)}
        </p>
        {difference !== 0 ? (
          <>
            <p>
              Trace the difference to an accepted advisor entry. Which event
              claimed cash moved when it did not, or missed a real payment?
            </p>
            <label>
              Entry to investigate{" "}
              <select
                aria-label="Trace cash difference"
                value={trace}
                onChange={(e) => setTrace(e.target.value)}
              >
                <option value="">Choose an event…</option>
                {scenario.events
                  .slice(0, 7)
                  .filter((entry) => entry.solution)
                  .map((entry) => (
                    <option value={entry.id} key={entry.id}>
                      {entry.title}
                    </option>
                  ))}
              </select>
            </label>
            {trace && (
              <p role="status">
                {cashCauses.includes(trace)
                  ? "Yes. Compare that accepted entry with the bank movement in the event."
                  : "That entry does not explain the cash difference. Check another accepted proposal."}
              </p>
            )}
          </>
        ) : (
          <p>
            Cash agrees. Still check whether profit or other balances were
            distorted by accepted advice.
          </p>
        )}
      </div>
      <div className="obligation-strip">
        {event.obligations.map((item) => (
          <div key={item.label}>
            <small>{item.label}</small>
            <strong>
              {money(
                item.label === "Cash available"
                  ? booksCash
                  : item.label === "Immediate shortfall"
                    ? item.amount - difference
                    : item.amount,
              )}
            </strong>
          </div>
        ))}
      </div>
      <div className="decision-choices">
        {event.choices.map((item) => (
          <button
            key={item.id}
            disabled={Boolean(selected)}
            className={selected === item.id ? "selected" : ""}
            onClick={() => onSelect(item)}
          >
            <b>{item.title}</b>
            <span>{item.text}</span>
          </button>
        ))}
      </div>
      {choice && (
        <div className={`decision-feedback ${choice.best ? "best" : ""}`}>
          <b>{choice.best ? "Strongest response" : "A partial response"}</b>
          <span>{choice.feedback}</span>
          <div className="compare">
            <table>
              <caption>Day 32 · Before and after each option</caption>
              <thead>
                <tr>
                  <th>Balance</th>
                  <th>Before</th>
                  {event.choices.map((c) => (
                    <th key={c.id}>{c.title}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[
                  "Cash",
                  "Accounts Payable",
                  "Bank Loan",
                  "assets",
                  "liabilities",
                  "equity",
                  "profit",
                ].map((k) => {
                  const value = (s) => s.values[k] ?? s[k],
                    initial = value(outcomes[0][6]);
                  return (
                    <tr key={k}>
                      <th>
                        {k === "Accounts Payable" ? "Trade creditors" : k}
                      </th>
                      <td>{money(initial)}</td>
                      {event.choices.map((c, i) => {
                        const n = value(outcomes[i][7]);
                        return (
                          <td
                            key={c.id}
                            className={n !== initial ? "diff" : ""}
                          >
                            {money(n)}
                            {n !== initial && (
                              <small>−{money(initial - n)}</small>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export function displayAccountValue(account, value) {
  return account.contra && value ? `(${money(value)})` : money(value);
}
export function StatementPanel({
  before,
  accounts,
  statements,
  ledger,
  activeTab,
  setActiveTab,
}) {
  const nonZeroAccounts = accounts.filter((account) => ledger[account.name]);
  return (
    <aside className="books-panel">
      <div className="panel-title">
        <div>
          <span>LIVE BOOKS</span>
          <small>Updates after a correct entry</small>
        </div>
        <span className="live-dot">LIVE</span>
      </div>
      <div className="book-tabs">
        <button
          className={activeTab === "statements" ? "active" : ""}
          onClick={() => setActiveTab("statements")}
        >
          Statements
        </button>
        <button
          className={activeTab === "ledger" ? "active" : ""}
          onClick={() => setActiveTab("ledger")}
        >
          Ledger
        </button>
      </div>
      {activeTab === "statements" ? (
        <div className="statement-view">
          <section>
            <h3>
              Balance sheet <span>NOW</span>
            </h3>
            <p className="statement-group-label">WHAT THE BUSINESS HAS</p>
            {accounts
              .filter((a) => a.type === "asset")
              .map((a) => (
                <div className="statement-line" key={a.name}>
                  <Term account={a} />
                  <b>
                    {displayAccountValue(a, statements.values[a.name])}
                    <Delta
                      value={
                        (a.contra ? -1 : 1) *
                        (statements.values[a.name] - before?.values[a.name])
                      }
                    />
                  </b>
                </div>
              ))}
            <div className="statement-total">
              <span>Total assets</span>
              <strong>
                {money(statements.assets)}
                <Delta value={statements.assets - before?.assets} />
              </strong>
            </div>
            <p className="statement-group-label">WHO FUNDED IT</p>
            {accounts
              .filter((a) => ["liability", "equity"].includes(a.type))
              .map((a) => (
                <div className="statement-line" key={a.name}>
                  <Term account={a} />
                  <b>
                    {money(statements.values[a.name])}
                    <Delta
                      value={statements.values[a.name] - before?.values[a.name]}
                    />
                  </b>
                </div>
              ))}
            {statements.profit !== 0 && (
              <div className="statement-line">
                <span>
                  {statements.profit < 0 ? "Current loss" : "Current profit"}
                </span>
                <b>
                  {money(statements.profit)}
                  <Delta value={statements.profit - before?.profit} />
                </b>
              </div>
            )}
            <div className="statement-total">
              <span>Liabilities + equity</span>
              <strong>
                {money(statements.liabilities + statements.equity)}
              </strong>
            </div>
          </section>
          <section>
            <h3>
              Income statement <span>TO DATE</span>
            </h3>
            <div className="statement-line">
              <span>Revenue</span>
              <b>
                {money(statements.revenue)}
                <Delta value={statements.revenue - before?.revenue} />
              </b>
            </div>
            <div className="statement-line">
              <span>Expenses</span>
              <b>
                ({money(statements.expenses)}
                <Delta value={statements.expenses - before?.expenses} />)
              </b>
            </div>
            <div
              className={`profit-total ${statements.profit < 0 ? "loss" : ""}`}
            >
              <span>PROFIT</span>
              <strong>
                {money(statements.profit)}
                <Delta value={statements.profit - before?.profit} />
              </strong>
            </div>
          </section>
        </div>
      ) : (
        <div className="ledger-view">
          {nonZeroAccounts.length === 0 && (
            <p className="empty-ledger">
              Post your first entry to open the ledger.
            </p>
          )}
          {nonZeroAccounts.map((account) => {
            const posted = ledger[account.name] ?? { debit: 0, credit: 0 };
            return (
              <div
                className={
                  before &&
                  before.values[account.name] !==
                    statements.values[account.name]
                    ? "t-account changed"
                    : "t-account"
                }
                key={account.name}
                title={account.plain}
              >
                <b>
                  {account.name}
                  <small>{account.plain}</small>
                </b>
                <div>
                  <span>
                    DR
                    <br />
                    <strong>{money(posted.debit)}</strong>
                  </span>
                  <span>
                    CR
                    <br />
                    <strong>{money(posted.credit)}</strong>
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
      <div className="cash-profit">
        <div>
          <small>CASH AVAILABLE</small>
          <strong>{money(statements.values.Cash)}</strong>
        </div>
        <div>
          <small>PROFIT TO DATE</small>
          <strong>
            {money(statements.profit)}
            <Delta value={statements.profit - before?.profit} />
          </strong>
        </div>
      </div>
      <p className="cash-profit-lesson">
        Profit is earned revenue minus expenses. Cash is money available to pay
        bills. An unpaid sale can raise profit while cash stays the same.
      </p>
    </aside>
  );
}

export function Guide({
  scenario,
  ledger,
  eventIndex,
  eventLog,
  statements,
  config,
}) {
  const v = statements.values;
  const [opening, equipment] = ["founding", "printer"].map((id) =>
    scenario.events.find((e) => e.id === id),
  );
  const capital = ledger["Owner Capital"] ? opening.solution[0].amount : 0;
  const purchase = ledger[scenario.accounts[3].name]
    ? equipment.solution.find((l) => l.account === "Cash").amount
    : 0;
  const repaid = ledger["Bank Loan"]?.debit || 0;
  const operating = v.Cash - capital + purchase + repaid;
  const current =
    v.Cash +
    v.Inventory +
    v["Prepaid Rent"] +
    v["Accounts Receivable"] -
    v["Accounts Payable"] -
    v["Bank Loan"];
  const signed = (n) => money(n);
  return (
    <div className="guide">
      <details>
        <summary>
          {eventIndex === 0
            ? "How do debits and credits work?"
            : "? Help & history"}
        </summary>

        <p>
          Debit (DR) is the left column. Credit (CR) is the right. Each row
          describes one change. Both columns must add up to the same amount.
        </p>
        <p>
          Use DR to increase assets or expenses. Use CR to increase debts, owner
          capital or revenue. Reverse the side for a decrease. Accumulated
          depreciation increases with CR because it reduces equipment value.
        </p>
        <p>
          Days skip ahead between transactions. A sale can need two entries on
          the same day.
        </p>
      </details>
      <details>
        <summary>Cash flow and working capital</summary>
        <p>
          Operating cash {signed(operating)} · Net equipment cash flow{" "}
          {signed(-purchase)} · Opening cash funding less principal repaid{" "}
          {signed(capital - repaid)} · Closing cash {money(v.Cash)}
        </p>
        <p>Direct bank payments to vendors are excluded from cash movements.</p>
        <p>
          Working capital {signed(current)} = cash + inventory + customer
          balances − supplier and bank debts. Assume the full loan falls due
          within a year.
        </p>
      </details>
      {eventLog.length > 0 && (
        <details>
          <summary>Review recorded events ({eventLog.length})</summary>
          {eventLog.map((item) => {
            const e = scenario.events.find((x) => x.id === item.eventId);
            return (
              <p key={e.id}>
                <b>{e.title}</b> ·{" "}
                {e.solution
                  ?.map((l) => l.side + " " + l.account + " " + money(l.amount))
                  .join(" / ") ||
                  e.choices.find((c) => c.id === item.decision).feedback}
              </p>
            );
          })}
        </details>
      )}
    </div>
  );
}
