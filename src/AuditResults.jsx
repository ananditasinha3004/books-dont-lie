import { auditSummary } from "./lib/audits";
export function AuditResults({ audits = [], classroom = false }) {
  const s = auditSummary(audits);
  const rate = (n, d) => (d ? Math.round((n / d) * 100) + "%" : "No data");
  return (
    <section className="audit-results">
      <h3>AI verification {classroom ? "across the class" : "this session"}</h3>
      {!classroom && <p>Four decisions are a starting point. Use class totals to compare patterns across learners.</p>}
      <table>
        <caption>{classroom ? "Class decision outcomes" : "This session: decision outcomes"}</caption>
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
      {classroom && <div className="audit-patterns">
        <h4>Acceptance by stated AI confidence</h4>
        {[[55,69],[70,84],[85,99]].map(([min,max]) => {
          const rows=audits.filter((a)=>a.claimedConfidence>=min && a.claimedConfidence<=max);
          return <p key={min}>{min}–{max}%: {rate(rows.filter((a)=>a.decision==="accepted").length,rows.length)} accepted ({rows.length} audits)</p>;
        })}
        <h4>Acceptance by error type</h4>
        {[...new Set(audits.filter((a)=>a.errorType).map((a)=>a.errorType))].map((type)=>{
          const rows=audits.filter((a)=>a.errorType===type);
          return <p key={type}>{type.replaceAll("_"," ")}: {rate(rows.filter((a)=>a.decision==="accepted").length,rows.length)} accepted ({rows.length})</p>;
        })}
        <h4>Learner confidence and correctness</h4>
        {["low","medium","high"].map((level)=>{
          const rows=audits.filter((a)=>a.learnerConfidence===level);
          const right=rows.filter((a)=>(a.decision==="accepted")===(a.verdict==="correct"));
          return <p key={level}>{level}: {rate(right.length,rows.length)} correct ({rows.length})</p>;
        })}
      </div>}
      {!classroom && audits.length > 0 && (
        <><p>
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
        </p><p>You accepted {audits.filter((a)=>a.claimedConfidence>=90 && a.decision==="accepted").length} of {audits.filter((a)=>a.claimedConfidence>=90).length} proposals rated at least 90% by the advisor.</p>
        <p>Your trust ratings before the proposals: {audits.map((a)=>a.trust || "not recorded").join(" → ")}. Compare these with the advisor's actual {audits.filter((a)=>a.verdict==="correct").length} correct of {audits.length} proposals.</p></>
      )}
    </section>
  );
}
