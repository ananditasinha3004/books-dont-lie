import { validateAuditRecords } from "./src/lib/audits.js";
import { randomBytes } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { makeCase, seedFor } from "./src/lib/cases.js";
const db = new DatabaseSync(process.env.CLASS_DB || "classes.sqlite");
db.exec(
  "CREATE TABLE IF NOT EXISTS rooms(code TEXT PRIMARY KEY, secret TEXT, expires INTEGER, support INTEGER); CREATE TABLE IF NOT EXISTS results(code TEXT, seat INTEGER, data TEXT, PRIMARY KEY(code,seat)); CREATE TABLE IF NOT EXISTS seats(code TEXT, seat INTEGER, token TEXT, PRIMARY KEY(code,seat), UNIQUE(code,token))",
);
// Bound memory and use socket addresses, never untrusted forwarded headers.
const buckets = new Map();
export async function classroom(req, res, next) {
  if (req.url != "/classroom") return next();
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "application/json");
  const send = (data) => res.end(JSON.stringify(data));
  const now = Date.now();
  for (const [key, value] of buckets)
    if (value.until <= now) buckets.delete(key);
  const ip = req.socket.remoteAddress || "local";
  const bucket = buckets.get(ip) || { count: 0, until: now + 60000 };
  if ((buckets.size >= 10000 && !buckets.has(ip)) || ++bucket.count > 120) {
    res.statusCode = 429;
    res.setHeader("Retry-After", "60");
    return send({ error: "Too many requests. Try again in one minute." });
  }
  buckets.set(ip, bucket);
  try {
    if (
      req.method !== "POST" ||
      (req.headers["content-type"] || "").split(";")[0].trim().toLowerCase() !==
        "application/json"
    )
      throw Error();
    let input = "";
    for await (const chunk of req) {
      input += chunk;
      if (input.length > 16000) throw Error();
    }
    let {
      action,
      code,
      secret,
      seat,
      token,
      record,
      support,
      reveal,
      hard,
      commitFirst,
    } = JSON.parse(input);
    db.prepare("DELETE FROM rooms WHERE expires < ?").run(Date.now());
    db.exec("DELETE FROM results WHERE code NOT IN (SELECT code FROM rooms)");
    db.exec("DELETE FROM seats WHERE code NOT IN (SELECT code FROM rooms)");
    if (action === "create") {
      const key = randomBytes(18).toString("hex"),
        room = randomBytes(4).toString("hex").toUpperCase();
      db.prepare("INSERT INTO rooms VALUES (?,?,?,?)").run(
        room,
        key,
        Date.now() + 7 * 86400000,
        Number(!!support) +
          2 * Number(!!reveal) +
          4 * Number(!!hard) +
          8 * Number(!!commitFirst),
      );
      return send({ code: room, secret: key });
    }
    const row = db.prepare("SELECT * FROM rooms WHERE code=?").get(code);
    if (!row) throw Error();
    if (action === "dashboard" && secret === row.secret)
      return send({
        support: Boolean(row.support & 1),
        reveal: Boolean(row.support & 2),
        hard: Boolean(row.support & 4),
        commitFirst: Boolean(row.support & 8),
        results: db
          .prepare("SELECT data FROM results WHERE code=?")
          .all(code)
          .map((r) => JSON.parse(r.data)),
      });
    if (action === "join" && !seat) {
      if (typeof token !== "string" || !/^[0-9a-f-]{36}$/.test(token))
        throw Error();
      const prior = db
        .prepare("SELECT seat FROM seats WHERE code=? AND token=?")
        .get(code, token);
      if (prior) seat = prior.seat;
      else {
        const used = new Set(
          db
            .prepare("SELECT seat FROM seats WHERE code=?")
            .all(code)
            .map((r) => r.seat),
        );
        seat = Array.from({ length: 999 }, (_, i) => i + 1).find(
          (n) => !used.has(n),
        );
        if (!seat) throw Error();
        db.prepare("INSERT INTO seats VALUES (?,?,?)").run(code, seat, token);
      }
    }
    if (!Number.isInteger(seat) || seat < 1 || seat > 999) throw Error();
    if (action === "join")
      return send({
        seat,
        seed: seedFor(code, seat),
        support: Boolean(row.support & 1),
        reveal: Boolean(row.support & 2),
        hard: Boolean(row.support & 4),
        commitFirst: Boolean(row.support & 8),
      });
    if (action === "submit") {
      const { preScore, postScore, hintsUsed, errors, crisisChoice, feedback } =
        record;
      if (
        ![preScore, postScore, hintsUsed].every(
          (x) => Number.isInteger(x) && x >= 0 && x <= 5,
        )
      )
        throw Error();
      const scenario = makeCase(
        seedFor(code, seat),
        null,
        row.support & 1 ? "guided" : row.support & 4 ? "hard" : "standard",
      );
      const auditRecords =
        record.audits === undefined
          ? []
          : validateAuditRecords(record.audits, scenario.events, scenario.seed);
      if (!scenario.events[7].choices.some((x) => x.id === crisisChoice))
        throw Error();
      const audits = Array.isArray(record.events)
        ? record.events.filter(
            (e) =>
              e.auditDecision === "accepted" || e.auditDecision === "rejected",
          )
        : [];
      const summary = {
        audits: auditRecords,
        auditsReviewed: Math.min(audits.length, 2),
        auditsRejected: Math.min(
          audits.filter((e) => e.auditDecision === "rejected").length,
          2,
        ),
        seat,
        preScore,
        postScore,
        hintsUsed,
        errors: Object.fromEntries(
          Object.entries(errors || {}).filter(
            ([k, v]) =>
              /^[a-z_]{1,24}$/.test(k) &&
              Number.isSafeInteger(v) &&
              v >= 0 &&
              v <= 10000,
          ),
        ),
        crisisChoice,
        feedback: String(feedback || "").slice(0, 100),
      };
      db.prepare("INSERT OR REPLACE INTO results VALUES (?,?,?)").run(
        code,
        seat,
        JSON.stringify(summary),
      );
      return send({ ok: true });
    }
    throw Error();
  } catch {
    res.statusCode = 400;
    send({ error: "Check your class code, seat or instructor key." });
  }
}
