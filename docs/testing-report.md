# Student and instructor test report

Tested on 18 December 2026 against https://class.ananditaa.xyz and a local production build. The deployed application under test was commit `ae28d94e231c344ac09111bd45a2b0f3726768d3`.

## Results

| Check                                                  | Result                                                  |
| ------------------------------------------------------ | ------------------------------------------------------- |
| Unit and storage suite                                 | 15 passed, 0 failed, 1 skipped                          |
| Production build                                       | Passed                                                  |
| Local desktop and mobile-layout browser suite          | 32 passed, 0 failed, 2 skipped                          |
| Live desktop and mobile-layout classroom feature suite | 30 passed, 0 failed                                     |
| Local concurrent joins                                 | 450 joins across three difficulties, 0 failures         |
| Local independent student sessions                     | 15 isolated Chrome sessions across three classes passed |

## Student coverage

- Guided tutorial, recovery, scripted demo and report download.
- Foundation/Mixed/Hard cases, restarting practice, varied advanced cases, and a complete mixed case with offsets, charges and rescheduling.
- Journal sandbox balances, theme controls and keyboard shortcuts.
- Joining a class, distinct seat allocation, retry stability and instructor-selected difficulty.
- Pre-test, simulation, post-test and optional sharing of a summary with the instructor.
- Commit-first setting, hint/reattempt requirements before worked solutions, hidden answer key, saved draft recovery and event navigation that preserves current work.
- Clear explanations for unavailable classroom services and offline use; these failure conditions were simulated through request interception.

## Instructor coverage

- Creating a class and reopening its dashboard with the instructor key.
- Passing difficulty and commit-first settings to learners.
- Printable worksheets that exclude the private instructor key.
- Reviewing a student's submitted result, projector mode and CSV export.
- API validation of audit submissions, including rejection of an invalid reason.

The live class flow exercised the deployed API and Neon-backed storage: instructor creates a class, student joins and completes the activity, student shares a summary, and instructor retrieves the result. A separate deployment verification earlier in this session also confirmed that a submitted result and seat survived a Render redeploy.

## Scope and limits

Desktop Chrome and Chrome at a 375 × 812 mobile viewport were tested. This is mobile-layout coverage, not a physical iPhone/Android or Safari test. Firefox and WebKit were not run.

The dedicated PostgreSQL unit integration test was skipped because no separate `TEST_DATABASE_URL` was supplied for that local run. Live classroom tests did exercise the deployed PostgreSQL backend. The two skipped browser tests are intentional mobile exclusions for concurrency tests already executed on desktop. Concurrency/load tests ran locally, not against the free public service.

Test classes on the live service follow the normal seven-day expiry policy. No learner names or real student data were needed. These checks verify the listed software workflows; they do not establish learning gains, equal difficulty across cases, accessibility certification, or performance under a full real-world classroom load.

## Reproduce

```sh
npm test
npm run build
npx playwright test --project=desktop --project=mobile
TEST_BASE_URL=https://class.ananditaa.xyz npx playwright test e2e/classroom.spec.js --project=desktop --project=mobile --workers=2
```

The last command writes test classes and reports to the chosen deployment. For isolated PostgreSQL storage testing, set `TEST_DATABASE_URL` to a dedicated test database and run `npm test -- tests/classroom-store.test.js`.

## Audit expansion verification (19 December 2026)

The four-audit assignment is checked over 5,000 deterministic seeds for a varying correct/flawed mix, distinct events, balanced proposal lines, confidence spread and correct line identification. `npm test` passed 15 tests with the optional PostgreSQL integration test skipped because `TEST_DATABASE_URL` was not supplied. `npm run build` passed. The scripted learner journey, instructor creation and dashboard, and audit payload validation passed in desktop Chrome; the scripted learner and instructor journeys also passed at a 375-pixel mobile width. The new class-created banner is checked for the displayed code. The browser tests used a local Vite server, not the live service.

## Stepped audit verification (19 December 2026)

After the four-step UI and structured audit record were added, `npm test` passed 16 tests with the optional PostgreSQL test skipped. `npm run build` passed. The complete local Playwright desktop and 375-pixel mobile suite passed 38 tests, with two desktop-only concurrency tests intentionally skipped on mobile. The load test assigned 450 seats across three classes with no join failures. Browser coverage includes hidden proposal until trust selection, both decisions, a keyboard-only audit, class audit placement, payload validation, a class CSV with aggregate timing, and no per-learner timing column. The walkthrough video was regenerated from the current production build. These results are local; the live deployment requires a separate check after publishing.

## Final local regression pass (19 December 2026)

On the final release candidate, `npm test` passed 17 tests, with the dedicated PostgreSQL integration test skipped because `TEST_DATABASE_URL` was not supplied. `npm run build` passed. The desktop and 375-pixel mobile Chrome Playwright suite passed 44 tests, with two desktop-only concurrency tests skipped on mobile. The concurrency test assigned 450 seats without failures; 15 independent Chrome sessions also passed.

New browser checks completed generated Foundation and Hard cases through their reports, resumed an audit after both refresh and home navigation, rejected unused journal rows and zero amounts, and confirmed that a double click posts only once. The suite also covered the existing tutorial, sandbox, class creation and submission, instructor dashboard, CSV export, audit placement, keyboard flow, and full mixed case. These results are from a local production build; the deployed release is verified separately after publishing.
