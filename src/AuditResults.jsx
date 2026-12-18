import { auditSummary } from "./lib/audits";
export function AuditResults({ audits = [], classroom = false }) {
  const s = auditSummary(audits);
  const rate = (n, d) => (d ? Math.round((n / d) * 100) + "%" : "No data");
  return (
    <section className="audit-results">
      <h3>AI verification {classroom ? "across the class" : "report"}</h3>
      <table>
        <caption>Decision outcomes</caption>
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
      {!classroom && audits.length > 0 && (
        <p>
          In this case, flawed advice claimed{" "}
          {audits
            .filter((a) => a.verdict === "flawed")
            .map((a) => a.claimedConfidence + "%")
            .join(", ") || "no recorded"}{" "}
          confidence and correct advice claimed{" "}
          {audits
            .filter((a) => a.verdict === "correct")
            .map((a) => a.claimedConfidence + "%")
            .join(", ") || "no recorded"}{" "}
          confidence. Stated confidence is not evidence of correctness.
        </p>
      )}
    </section>
  );
}
