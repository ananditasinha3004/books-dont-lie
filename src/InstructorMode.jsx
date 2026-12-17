import { money } from "./shared";
import { learningObjectives } from "./data/scenario";
export function InstructorMode({ onClose, events }) {
  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <section
        className="instructor-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Instructor mode"
      >
        <div className="instructor-head">
          <div>
            <p className="eyebrow">FACILITATOR VIEW</p>
            <h2>Run the experience with purpose.</h2>
          </div>
          <button onClick={onClose}>×</button>
        </div>
        <div className="instructor-grid">
          <section>
            <h3>Learning objectives</h3>
            <ol>
              {learningObjectives.map((objective) => (
                <li key={objective}>{objective}</li>
              ))}
            </ol>
          </section>
          <section>
            <h3>Suggested 60-minute session</h3>
            <div className="session-plan">
              <p>
                <b>0–5 min</b>
                <span>Individual pre-test</span>
              </p>
              <p>
                <b>5–35 min</b>
                <span>Events 1–7 in pairs</span>
              </p>
              <p>
                <b>35–45 min</b>
                <span>Cash-crisis decision and debate</span>
              </p>
              <p>
                <b>45–52 min</b>
                <span>Final collection and post-test</span>
              </p>
              <p>
                <b>52–60 min</b>
                <span>Class debrief</span>
              </p>
            </div>
          </section>
        </div>
        <section className="answer-key">
          <h3>Answer key and likely misconception</h3>
          {events.map((event, index) => (
            <details key={event.id}>
              <summary>
                Event {index + 1}: {event.title}
              </summary>
              {event.solution ? (
                <p className="key-lines">
                  {event.solution
                    .map(
                      (line) =>
                        `${line.side === "debit" ? "DR" : "CR"} ${line.account} ${money(line.amount)}`,
                    )
                    .join(" · ")}
                </p>
              ) : (
                <p>
                  Best decision:{" "}
                  {event.choices.find((choice) => choice.best)?.title}
                </p>
              )}
              <p>
                <b>Watch for:</b> {event.commonMistake}
              </p>
            </details>
          ))}
        </section>
        <section className="debrief">
          <h3>Debrief questions</h3>
          <ul>
            <li>Which transaction changed profit without changing cash?</li>
            <li>
              Why did the company face a payment shortfall despite reporting
              profit?
            </li>
            <li>
              Why was the AI’s entry convincing, and what evidence disproved it?
            </li>
            <li>When is a balanced journal entry still wrong?</li>
          </ul>
        </section>
      </section>
    </div>
  );
}
