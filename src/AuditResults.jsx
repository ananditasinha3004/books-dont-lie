import { auditSummary } from "./lib/audits";
const rate = (n, d) => (d ? Math.round((n / d) * 100) + "%" : "No data");
const correctDecision = (a) =>
  (a.decision === "accepted") === (a.verdict === "correct");
export function AuditResults({ audits = [], classroom = false }) {
  const s = auditSummary(audits);
  const measured = audits.filter((a) => a.auditVersion === 2);
  const withQuestions = measured.filter((a) => a.questionsAsked?.length);
  const withoutQuestions = measured.filter((a) => !a.questionsAsked?.length);
  const trustLevels = { low: 0, medium: 1, high: 2 };
  let aligned = 0,
    opportunities = 0;
  for (let i = 1; i < audits.length; i++) {
    const prior = audits[i - 1],
      current = audits[i];
    if (!(prior.trust in trustLevels) || !(current.trust in trustLevels))
      continue;
    opportunities++;
    const change = trustLevels[current.trust] - trustLevels[prior.trust];
    if (prior.verdict === "correct" ? change >= 0 : change <= 0) aligned++;
  }
  return (
    <section className="audit-results">
      <h3>AI verification {classroom ? "across the class" : "this session"}</h3>
      {!classroom && (
        <p>
          Four decisions are a starting point. Use class totals to compare
          patterns across learners.
        </p>
      )}
      <table>
        <caption>
          {classroom
            ? "Class decision outcomes"
            : "This session: decision outcomes"}
        </caption>
        <thead>
          <tr>
            <th>AI advice</th>
            <th>Learner rejected</th>
            <th>Learner accepted</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th>Flawed</th>
            <td>Caught it: {s.caught}</td>
            <td>Missed it: {s.missed}</td>
          </tr>
          <tr>
            <th>Correct</th>
            <td>False alarm: {s.falseAlarm}</td>
            <td>Correct trust: {s.correctTrust}</td>
          </tr>
        </tbody>
      </table>
      <p>
        Catch rate: {rate(s.caught, s.caught + s.missed)} · False-alarm rate:{" "}
        {rate(s.falseAlarm, s.falseAlarm + s.correctTrust)}
      </p>
      <p>
        Reason identified correctly: {s.identified} of {s.total} reviewed
        audits.
      </p>
      {Object.entries(s.byType).map(([type, v]) => (
        <p key={type}>
          {type.replaceAll("_", " ")}: {rate(v.missed, v.total)} missed;{" "}
          {v.identified}/{v.total} identified the reason.
        </p>
      ))}
      {classroom ? (
        <div className="audit-patterns">
          <h4>Acceptance by stated AI confidence</h4>
          {[
            [55, 69],
            [70, 84],
            [85, 99],
          ].map(([min, max]) => {
            const rows = audits.filter(
              (a) => a.claimedConfidence >= min && a.claimedConfidence <= max,
            );
            return (
              <p key={min}>
                {min}–{max}%:{" "}
                {rate(
                  rows.filter((a) => a.decision === "accepted").length,
                  rows.length,
                )}{" "}
                accepted ({rows.length} audits)
              </p>
            );
          })}
          <h4>Acceptance by error type</h4>
          {[
            ...new Set(
              audits.filter((a) => a.errorType).map((a) => a.errorType),
            ),
          ].map((type) => {
            const rows = audits.filter((a) => a.errorType === type);
            return (
              <p key={type}>
                {type.replaceAll("_", " ")}:{" "}
                {rate(
                  rows.filter((a) => a.decision === "accepted").length,
                  rows.length,
                )}{" "}
                accepted ({rows.length})
              </p>
            );
          })}
          <h4>Learner confidence and correctness</h4>
          {["low", "medium", "high"].map((level) => {
            const rows = audits.filter((a) => a.learnerConfidence === level);
            return (
              <p key={level}>
                {level}:{" "}
                {rate(rows.filter(correctDecision).length, rows.length)} correct
                ({rows.length})
              </p>
            );
          })}
          <h4>Questions asked and accuracy</h4>
          <p>
            Asked at least one question:{" "}
            {rate(
              withQuestions.filter(correctDecision).length,
              withQuestions.length,
            )}{" "}
            correct ({withQuestions.length} audits)
          </p>
          <p>
            Asked no question:{" "}
            {rate(
              withoutQuestions.filter(correctDecision).length,
              withoutQuestions.length,
            )}{" "}
            correct ({withoutQuestions.length} audits)
          </p>
          <p>
            Average time to decision:{" "}
            {measured.length
              ? Math.round(
                  measured.reduce((sum, a) => sum + a.timeToDecision, 0) /
                    measured.length,
                ) + " seconds"
              : "No data"}{" "}
            across submitted audits.
          </p>
        </div>
      ) : (
        audits.length > 0 && (
          <>
            <p>
              Your trust rating moved with the advisor's previous record on{" "}
              {aligned} of {opportunities} occasions. A correct answer can
              support more trust; an error can call for less.
            </p>
            <p>
              You accepted{" "}
              {
                audits.filter(
                  (a) => a.claimedConfidence >= 90 && a.decision === "accepted",
                ).length
              }{" "}
              of {audits.filter((a) => a.claimedConfidence >= 90).length}{" "}
              proposals rated at least 90% by the advisor. Compare that pattern
              with your actual decisions.
            </p>
            <p>
              Stated confidence is not evidence of correctness. The advisor was
              correct on {audits.filter((a) => a.verdict === "correct").length}{" "}
              of {audits.length} proposals.
            </p>
          </>
        )
      )}
    </section>
  );
}
