# Books Don’t Lie — But AI Might

A browser-based accounting lab for first-time learners. Audit two scripted examples of AI advice, construct eight journal entries and choose how to handle a cash shortage. Three hints are shared across nine events. There are no game points.

## Run

Use Node 22.12 or newer in the Node 22 series. Run `npm ci`, then `npm run dev`. For an offline copy run `npm run build` and open dist/index.html. The standalone file supports the guided tutorial and new practice cases. No external fonts, accounts or model keys are needed. The classroom service requires Node and SQLite. Use `npm start` to preview the built app locally. Keep development and preview servers private.

## Teach

Open Instructor mode on the home screen. Create a class and keep its private key separate from the student code. Assign a different number from 1–999 to each learner. Choose a seat for its worksheet or solution. Reopen the dashboard with the code and private key. Refresh to see submitted summaries. A learner can join on the same server with a class code and seat. A localhost link works only on the host computer. Use a managed HTTPS deployment with persistent storage for remote classes.

The tutorial includes a public worked key. Practice and class exercises vary the business, amounts, assessment wording and positions, and advice. A class code and seat reproduce the same case. Case templates live in src/data/scenario.js and generation rules in src/lib/cases.js. Change the version and save key together when changing saved case semantics.

## Data and limitations

One unfinished attempt stays in browser storage until completion, replacement or clearing site data. Avoid shared browsers. Completed reports can be downloaded locally. Class sharing is optional and sends the attempt record including timestamps, seat, decisions, timing, errors, quiz totals and optional feedback to the classroom server. The server stores a summary per seat in classes.sqlite. Classes expire after seven days and are purged on subsequent requests. No names are requested. Seat numbers may still be identifiable to instructors.

Use for formative practice. Anyone with the code can submit for a seat. The latest summary replaces an earlier submission. Answers are reproducible from public source. The class key limits access to the dashboard, without providing exam security. Scores are descriptive only. No learner study has established question equivalence or learning impact.

## Verify

Run `npm test` and `npm run build`. With Chrome installed, run `npx playwright test --project=desktop --project=mobile`. For additional engines install Firefox and WebKit through Playwright and run `npx playwright test`. Test classrooms use an in-memory database. See docs for the pilot protocol.

## Verifying the scripted advisor

Each generated case now includes one correct and one flawed advisor proposal, with varied error types and seeded amounts. Learners mark lines, choose a reason, rate their confidence, and accept or reject before seeing the verdict and statement comparison. Instructors can optionally require a draft entry before advice appears, alongside the existing difficulty and worked-entry controls.

The advisor is intentionally scripted for reproducibility. Stated confidence does not track correctness. The design teaches verification while measuring both automation bias (accepting flawed advice) and algorithm aversion (rejecting correct advice). Reports show caught errors, misses, false alarms and correct trust; class reports aggregate by error type and export audit fields to CSV. See [the audit bank and teaching notes](docs/audit-error-bank.md). Saved attempts reset with schema version 6; older classroom summaries remain readable.
