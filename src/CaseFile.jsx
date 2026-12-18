import { useEffect, useRef } from "react";
import { money } from "./shared";

const documents = {
  founding: "Deposit advice",
  printer: "Equipment purchase",
  inventory: "Delivery note",
  "credit-sale": "Customer invoice",
  cogs: "Materials issued",
  rent: "Rent payment",
  depreciation: "Month-end adjustment",
  "cash-crisis": "Payment decision",
  collection: "Customer receipt",
};

export function CaseIndex({
  events,
  current,
  selected,
  select,
  notes,
  complete,
}) {
  const active = useRef(null);
  useEffect(() => {
    active.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [selected]);
  return (
    <nav className="case-index" aria-label="Case timeline">
      <h2>Case file</h2>
      <ol>
        {events.map((item, i) => (
          <li key={item.id}>
            <button
              ref={i === selected ? active : null}
              disabled={i > current}
              aria-current={i === selected ? "step" : undefined}
              onClick={() => select(i === current ? null : i)}
            >
              <small>
                Day {item.day}{" "}
                {i < current || (i === current && complete)
                  ? " · Done"
                  : i === current
                    ? " · Current"
                    : ""}
              </small>
              {documents[item.id] || item.title}
              {notes[item.id]?.trim() && <span aria-label="Has notes"> ✎</span>}
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function Evidence({ item, notes, setNotes, company }) {
  return (
    <article className="case-source">
      <header>
        <strong>{company}</strong>
        <span>
          Day {item.day} / {documents[item.id] || item.tag}
        </span>
      </header>
      <p>{item.story}</p>
      <label>
        My notes
        <textarea
          rows={2}
          maxLength={2000}
          placeholder="What changed hands? What is still owed?"
          value={notes[item.id] || ""}
          onChange={(e) => setNotes({ ...notes, [item.id]: e.target.value })}
        />
      </label>
    </article>
  );
}

export function CaseRecord({ events, log, notes }) {
  return (
    <section className="case-record">
      <h2>Case history</h2>
      {events.map((item) => {
        const entry = log.find((row) => row.eventId === item.id);
        if (!entry) return null;
        const choice = item.choices?.find((c) => c.id === entry.decision);
        return (
          <details key={item.id}>
            <summary>
              Day {item.day} · {item.title}
            </summary>
            <p>{item.story}</p>
            {entry.auditDecision && <p>Advisor entry {entry.auditDecision}</p>}
            {choice && <p>{choice.label || choice.title || choice.id}</p>}
            {(item.solution || choice?.payment)?.map((line, i) => (
              <div key={i}>
                {line.side} · {line.account} · {money(line.amount)}
              </div>
            ))}
            {notes[item.id] && <blockquote>{notes[item.id]}</blockquote>}
          </details>
        );
      })}
    </section>
  );
}
