# Books Don’t Lie — But AI Might

Can a profitable business run out of cash? Follow a small business through 35 days, from the owner’s first deposit to a customer’s final payment. Record eight journal entries in Indian rupees, review two advisor proposals and decide what to do when the bills come due.

**9 events · 35–45 minutes · 3 shared hints · React, Vite and SQLite**

![Books Don’t Lie home page with the guided tutorial, classroom controls and practice options](docs/home.png)

## Run locally

Use Node.js 22.12 or later in the 22.x series. From the project directory, run

```sh
npm ci
npm run dev
```

Open the local URL printed in the terminal. The app includes a scripted advisor and needs no model API key.

| Choose | What you can do |
| --- | --- |
| Guided tutorial | Follow a fixed case with step-by-step cues. |
| New practice case | Choose Foundation, Mixed or Hard. Start a fresh case at any point. |
| Free practice sandbox | Enter your own transactions and watch the statements change. |
| Classroom mode | Join with a class code or set up a class and review its results. |

For an **offline copy**, run `npm run build` and open `dist/index.html`. The single file supports individual practice. Shared classes require the running Node server and SQLite database.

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

SQLite stores the latest submission per seat in `classes.sqlite`. Classes expire after seven days and are purged on subsequent requests. The app asks for no names, though instructors may recognise seat numbers. Use it for formative practice. Anyone with the code can join. The server checks a browser token before accepting a report for that seat. The answer logic is public. Scores are descriptive. Case equivalence and learning gains have yet to be established in a learner study.

## Verify changes

With Chrome installed, run

```sh
npm test
npm run build
npx playwright test --project=desktop --project=mobile
```

The unit suite checks seeded audits, journal balance and cash-crisis outcomes. Playwright uses an in-memory classroom database and tests desktop and mobile layouts in Chrome. The desktop suite also checks 450 simultaneous requests across three difficulties and 15 isolated Chrome sessions. To test Firefox and WebKit, install those browsers through Playwright and run `npx playwright test`.

The [case generator](src/lib/cases.js) combines [scenario templates](src/data/scenario.js) with the [advisor bank](src/lib/audits.js). The [accounting engine](src/lib/accounting.js) calculates ledger balances and statements.

## Deploy with classroom mode

Use a Node web service with a persistent volume. A static host can serve the offline build, but it cannot run `/classroom` or preserve SQLite data.

On Render, create a Web Service from this repository. Set the build command to `npm ci && npm run build`, the start command to `npm start`, and add `CLASS_DB=/var/data/classes.sqlite`. Attach a persistent disk mounted at `/var/data`. Add a health check for `/healthz`. Free Render services have ephemeral filesystems, so they are unsuitable for classroom data. Render persistent disks are available for paid web services. See [Render persistent disks](https://render.com/docs/disks) and [Render custom domains](https://render.com/docs/custom-domains).

`npm start` runs the production Node HTTP server in `server.js`, serving the single-file build and classroom API. Run `npm run build` first. It uses Render's `PORT` environment variable (default 4173) and binds to `0.0.0.0`. Only the built HTML is exposed; source files and databases are not served. SIGTERM and SIGINT allow active requests to finish before shutdown.

After the first deploy, add your domain in the service’s Custom Domains settings. Add the DNS record Render displays at your registrar. Use the root domain or a subdomain such as `class.example.com`. Render provisions HTTPS and redirects HTTP traffic after DNS verification.

Test the generated service URL before changing DNS. Create a class, open the URL in an instructor window, open the same URL in an incognito student window, join, submit a report and refresh the instructor dashboard. Then connect the domain and repeat the test. Keep the instructor key private.
