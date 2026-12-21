# Books Don’t Lie — But AI Might

An interactive accounting case for first-time learners. Run a small business for 35 days, record nine events, inspect the statements, and decide whether a confident AI advisor’s journal entries deserve trust. The company can earn a profit and still face a cash crisis.

**[Open the live app](https://class.ananditaa.xyz)** · Allow about 35–45 minutes for a full case.

![Four-step advisor audit walkthrough](docs/audit-step.gif)

## Try it

1. Choose **Guided tutorial** for a fixed case with step cues, or **New practice case** for Foundation, Mixed, or Hard difficulty.
2. Predict the effect of each event, build its journal entry, and watch the ledger and financial statements change. A shared hint budget spans the case.
3. On four events, rate your trust before seeing the advisor’s proposal. Inspect its lines, ask for evidence, decide whether to accept it, and rate your confidence before the reveal.
4. Make a decision at the cash crisis, complete the post-test, and download your learning report. **Free practice sandbox** lets you try your own entries separately.

Progress in an unfinished case, including the current audit step, is saved in the browser. The advisor is scripted and deterministic; the app needs no AI account or API key.

## Use it with a class

Instructors select **Create or manage a class**, set the difficulty and audit placement, and share the class code. Learners join anonymously and receive distinct, reproducible seats. Instructors can optionally require a learner’s own entry before showing advice, control access to worked entries, review aggregate audit outcomes and confidence patterns, use projector mode, and export results as CSV. Learners choose whether to share their report with the instructor.

See the [instructor guide](docs/development.md#run-a-class) for classroom steps and discussion prompts.

## Run locally

Use Node.js 22.12 or later in the 22.x series.

```sh
npm ci
npm run dev
```

For the production server and classroom API, run `npm run build` and then `npm start`. Without `DATABASE_URL`, local classes use SQLite. The [development and deployment guide](docs/development.md) covers offline use, PostgreSQL, and Render.

## Verify

```sh
npm test
npm run build
npx playwright test --project=desktop --project=mobile
```

The browser suite covers the full learner journey, classroom and instructor workflows, audit recovery, journal validation, and concurrent joins. Chrome is required for these two Playwright projects. See the [testing report](docs/testing-report.md) for results and limits.

## Project notes

[Audit error bank](docs/audit-error-bank.md) · [Concept and AI content record](docs/concept-and-prompt-log.md) · [Competition materials](docs/competition.md)
