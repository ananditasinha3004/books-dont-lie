# Books Don’t Lie — But AI Might

**[Open the live app](https://class.ananditaa.xyz)** · [Test report](docs/testing-report.md) · [Teaching notes](docs/audit-error-bank.md)

An interactive accounting simulation for students and instructors. Practise journal entries, explore profit versus cash, and learn to question confident but flawed AI advice.

Can a profitable business run out of cash? Follow a small business through 35 days, from the owner’s first deposit to a customer’s final payment. Record eight journal entries in Indian rupees, review two advisor proposals and decide what to do when the bills come due.

**9 events · 35–45 minutes · 3 shared hints · React, Vite and PostgreSQL/SQLite**

![Books Don’t Lie home page with the guided tutorial, classroom controls and practice options](docs/home.png)

## Start here

- **Students:** open the [live app](https://class.ananditaa.xyz) and start the guided tutorial, try a practice case, or join using your instructor’s class code.
- **Instructors:** choose **Create or manage a class**, save your private instructor key, and share the app link and class code. Review submitted summaries, print worksheets, or export results as CSV.
- **Independent learners:** use the tutorial and sandbox without creating a class or account.

The first visit can take longer while the free server wakes up. Classroom results are stored separately in PostgreSQL and expire after seven days; export the CSV if you need to keep them longer. The advisor is scripted and requires no AI subscription or API key.

## Run locally

Use Node.js 22.12 or later in the 22.x series. From the project directory, run

```sh
npm ci
npm run dev
```

Open the local URL printed in the terminal. The app includes a scripted advisor and needs no model API key.

| Choose                | What you can do                                                    |
| --------------------- | ------------------------------------------------------------------ |
| Guided tutorial       | Follow a fixed case with step-by-step cues.                        |
| New practice case     | Choose Foundation, Mixed or Hard. Start a fresh case at any point. |
| Free practice sandbox | Enter your own transactions and watch the statements change.       |
| Classroom mode        | Join with a class code or set up a class and review its results.   |

For an **offline copy**, run `npm run build` and open `dist/index.html`. The single file supports individual practice. Shared classes require the running Node server and a PostgreSQL or SQLite database.

## Run a class

1. Open **Create or manage a class**. Choose a difficulty, decide whether to allow worked entries and enable **Commit own entry before seeing the advisor** if desired.
2. Select **Create a new class**. Save the private instructor key to reopen the dashboard. Share the app URL and class code with students.
3. Students choose **Join a class**. The server assigns an anonymous seat and remembers it in that browser. The class code, difficulty and seat reproduce the case. Select the same seat in the instructor view for its answer key and printable worksheet.
4. After the post-test, students can choose **Share summary with instructor**. The dashboard refreshes every 15 seconds. Use projector mode for discussion or export the class results as CSV.

Seats are unique within each class. Each group of five consecutive seats in a new class gets all five AI error types. Each student also reviews one correct proposal. The error categories repeat across larger groups, while the combination of transaction templates varies by seat.

**Testing on one laptop** works with an instructor window and a private student window using the same local URL. Use separate browser profiles to simulate additional students because tabs in one profile share a seat. For a trusted local network, run `npm run build`, then `npm run classroom:lan` and share the Network URL. A localhost link only works on the host computer. Remote classes need a shared HTTPS server with persistent storage.

## How the advisor works

With **Commit First**, students prepare a balanced draft before seeing advice. Saving the draft leaves the live books unchanged. Students then inspect the proposal, mark suspect lines, choose a reason, rate their confidence and decide whether to accept or reject it. The reveal compares the two sets of statements before the learner posts the final entry.

The advisor is scripted so instructors can reproduce each example. Correct and flawed proposals draw from the same 55–99% confidence range. The report distinguishes caught errors, misses, false alarms and correct trust. Instructors can use those results to discuss both automation bias and algorithm aversion.

See the [audit bank and teaching notes](docs/audit-error-bank.md) and [learner testing protocol](docs/learner-testing-protocol.md).

## Data and limits

The browser keeps one unfinished attempt until completion, replacement or clearing site data. Reports can be downloaded locally. Optional classroom submissions include scores, hints, error counts, audit choices and ratings, the crisis decision and optional feedback. Written audit evidence and initial drafts stay out of the class summary.

The database stores the latest submission per seat: PostgreSQL when `DATABASE_URL` is set, or local SQLite in `classes.sqlite` otherwise. Classes expire after seven days and are purged on subsequent requests. The app asks for no names, though instructors may recognise seat numbers. Use it for formative practice. Anyone with the code can join. The server checks a browser token before accepting a report for that seat. The answer logic is public. Scores are descriptive. Case equivalence and learning gains have yet to be established in a learner study.

## Verify changes

With Chrome installed, run

```sh
npm test
npm run build
npx playwright test --project=desktop --project=mobile
```

The unit suite checks seeded audits, journal balance and cash-crisis outcomes. Playwright uses an in-memory classroom database and tests desktop and mobile layouts in Chrome. The desktop suite also checks 450 simultaneous requests across three difficulties and 15 isolated Chrome sessions. To test Firefox and WebKit, install those browsers through Playwright and run `npx playwright test`.

To run the classroom feature suite against an existing deployment:

```sh
TEST_BASE_URL=https://class.ananditaa.xyz npx playwright test e2e/classroom.spec.js --project=desktop --project=mobile --workers=2
```

This creates test classes and submissions on the target server. Use a test deployment when possible; avoid running the concurrency suite against the public service. See the [test report](docs/testing-report.md) for verified coverage and limitations.

The [case generator](src/lib/cases.js) combines [scenario templates](src/data/scenario.js) with the [advisor bank](src/lib/audits.js). The [accounting engine](src/lib/accounting.js) calculates ledger balances and statements.

## Deploy with classroom mode

Use the Free Render web service defined in `render.yaml` with a separate Neon Free PostgreSQL database. The database stores class codes, seats and submitted results independently of the web server, so Render sleeping, restarting or redeploying does not erase them. Local development still uses SQLite unless `DATABASE_URL` is set. The existing seven-day class expiry policy applies to both databases; export results as CSV for longer retention.

Create a Neon project on its Free plan, then supply its PostgreSQL connection string as the secret `DATABASE_URL` in Render. Use Neon's pooled connection string with SSL enabled. Never commit it or prefix it with `VITE_`: it belongs only on the server. The app creates its tables on startup. It refuses to start on Render without `DATABASE_URL`, preventing accidental use of ephemeral storage. This does not copy any existing local SQLite classes into Postgres.

The Blueprint uses `plan: free`, no disk, build command `npm ci --include=dev && npm run build`, start command `npm start`, and health check `/healthz`. Free plans have usage limits, and Render sleeps after inactivity, causing a slow first visit. Keep both accounts on their Free plans; no paid database or disk is needed. See [Render free hosting](https://render.com/docs/free), [Neon pricing](https://neon.com/pricing), and [Render custom domains](https://render.com/docs/custom-domains).

For PostgreSQL integration tests, set `TEST_DATABASE_URL` to a dedicated test database and run `npm test -- tests/classroom-store.test.js`; it checks concurrent joins, retry stability and persistence across reconnects. The same variable runs the browser suite against Postgres. Without it, tests use local SQLite and the Postgres integration test is explicitly skipped.

`npm start` runs the production Node HTTP server in `server.js`, serving the single-file build and classroom API. Run `npm run build` first. It uses Render's `PORT` environment variable (default 4173) and binds to `0.0.0.0`. Only the built HTML is exposed; source files and databases are not served. SIGTERM and SIGINT allow active requests to finish before shutdown.

After the first deploy, add your domain in the service’s Custom Domains settings. Add the DNS record Render displays at your registrar. Use the root domain or a subdomain such as `class.example.com`. Render provisions HTTPS and redirects HTTP traffic after DNS verification.

Test the generated service URL before changing DNS. Create a class, open the URL in an instructor window, open the same URL in an incognito student window, join, submit a report and refresh the instructor dashboard. Then connect the domain and repeat the test. Keep the instructor key private.
