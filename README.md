# Books Don’t Lie — But AI Might

**Run a small business for 35 days. Keep its books. Catch the AI when it gets them wrong.**

An interactive accounting case for first-time learners. Record nine business events, watch the financial statements change, and decide whether a confident AI advisor’s journal entries deserve your trust. Your company can earn a profit and still run out of cash.

**[Open the live app](https://class.ananditaa.xyz)** · About 35–45 minutes · No AI account or API key needed

## The experience

<img src="https://github.com/user-attachments/assets/d1786355-af97-47d2-a766-710b0136f265" alt="Accounting Lab welcome screen with guided tutorial and classroom options" width="100%">

## How to play

1. **Pick a case.** Start with **Guided tutorial** for a fixed walkthrough with step cues, or choose **New practice case** for Foundation, Mixed, or Hard difficulty.
2. **Build the books.** Predict each event’s effect, enter the journal lines, and see the ledger and statements update. A shared hint budget spans the case.
3. **Audit the advisor.** On four events, rate your trust before seeing the proposal. Inspect the lines, ask for evidence, accept or reject the entry, and rate your confidence before the reveal.
4. **Face the cash crisis.** Make a decision, complete the post-test, and download your learning report.

<img src="https://github.com/user-attachments/assets/f296a5ba-9da9-4d96-9c6a-fa6d0cf68aff" alt="Advisor trust assessment alongside the live balance sheet and income statement" width="100%">

The **Free practice sandbox** lets you try your own entries. Progress in an unfinished case, including the current audit step, is saved in your browser. The advisor is scripted and deterministic, making cases reproducible for classroom discussion.

## For instructors

Select **Create or manage a class**, set the difficulty and audit placement, and share the class code. Learners join anonymously and receive distinct, reproducible seats.

Instructors can require learners to make their own entry before seeing advice, control access to worked entries, review aggregate audit outcomes and confidence patterns, use projector mode, and export results as CSV. Learners choose whether to share their report.

## Run locally

Requires Node.js 22.12 or later in the 22.x series.

```sh
npm ci
npm run dev
```

For the production server and classroom API:

```sh
npm run build
npm start
```

Without `DATABASE_URL`, local classes use SQLite.

## Tests

```sh
npm test
npm run build
npx playwright test --project=desktop --project=mobile
```

The browser suite covers the learner journey, classroom and instructor workflows, audit recovery, journal validation, and concurrent joins. Both Playwright projects require Chrome.

## Submission documents

- [Concept note (PDF)](docs/concept-note.pdf)
- [Prompt log (Word)](docs/Prompt-log.docx)
- [Teaching note (PDF)](docs/teaching-note.pdf)
