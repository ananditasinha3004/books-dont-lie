import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { openStore } from "../classroom-store.js";

for (const backend of ["sqlite", "postgres"]) {
  test(
    `${backend}: concurrent seats, retries and reports survive reconnection`,
    {
      skip: backend === "postgres" && !process.env.TEST_DATABASE_URL,
    },
    async () => {
      const dir = await mkdtemp(join(tmpdir(), "classroom-store-test-"));
      const env =
        backend === "postgres"
          ? { DATABASE_URL: process.env.TEST_DATABASE_URL }
          : { CLASS_DB: join(dir, "test.sqlite") };
      const code = randomUUID();
      let store = await openStore(env);
      let second;
      try {
        await store.query("INSERT INTO rooms VALUES (?,?,?,?)", [
          code,
          "test-key",
          Date.now() + 86400000,
          0,
        ]);
        second = await openStore(env);
        const tokens = Array.from({ length: 30 }, () => randomUUID());
        const seats = await Promise.all(
          tokens.map((token, i) =>
            (i % 2 ? second : store).reserve(code, token),
          ),
        );
        assert.equal(new Set(seats).size, 30);
        assert.deepEqual(
          [...seats].sort((a, b) => a - b),
          Array.from({ length: 30 }, (_, i) => i + 1),
        );
        const retries = await Promise.all(
          Array.from({ length: 10 }, () => second.reserve(code, tokens[0])),
        );
        assert.ok(retries.every((seat) => seat === seats[0]));
        const upsert =
          "INSERT INTO results VALUES (?,?,?) ON CONFLICT(code,seat) DO UPDATE SET data=excluded.data";
        await store.query(upsert, [
          code,
          seats[0],
          JSON.stringify({ postScore: 2 }),
        ]);
        await store.query(upsert, [
          code,
          seats[0],
          JSON.stringify({ postScore: 5 }),
        ]);
        await second.close();
        second = null;
        await store.close();
        store = null;
        store = await openStore(env);
        assert.equal(await store.reserve(code, tokens[0]), seats[0]);
        const rows = await store.query(
          "SELECT data FROM results WHERE code=?",
          [code],
        );
        assert.equal(rows.length, 1);
        assert.equal(JSON.parse(rows[0].data).postScore, 5);
      } finally {
        if (second) await second.close();
        if (store) {
          for (const table of ["results", "seats", "rooms"])
            await store.query(`DELETE FROM ${table} WHERE code=?`, [code]);
          await store.close();
        }
        await rm(dir, { recursive: true, force: true });
      }
    },
  );
}

test("Render refuses ephemeral SQLite when DATABASE_URL is missing", async () => {
  await assert.rejects(
    openStore({ RENDER: "true" }),
    /DATABASE_URL is required/,
  );
});
