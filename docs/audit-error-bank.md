# Scripted advisor error bank

The advisor is deterministic. No live AI call is made. Each case has four seeded audits: either two correct and two flawed, or one correct and three flawed. Classroom and practice cases begin auditing after two entries by default; instructors may choose zero, one or two entries. The guided tutorial keeps an early correct example to show how a plausible advisor can earn trust before a later error. The order and mix vary by seat.

| Variant | Event | Flaw to check |
| --- | --- | --- |
| `wrong_account` | Credit sale | An unpaid invoice is posted to Cash instead of Accounts Receivable. |
| `wrong_side` | Depreciation | Debits and credits are reversed even though totals balance. |
| `wrong_treatment` | Equipment purchase | A long-lived asset is charged as a current expense. |
| `wrong_explanation` | Rent | This month's rent is called a future advance and posted to Prepaid Rent. |
| `invented_fact` | Inventory purchase | The advisor claims a supplier advance that the event never mentions. |
| `timing` | Depreciation | Twelve months are charged for a one-month event. |
| `wrong_amount` | Inventory consumed | ₹1,000 is added beyond the stated amount. |
| `missing_leg` | Split sale or material use | A separate payment, offset or expense line is omitted and folded into another line. |
| correct | Funding, cost, rent, collection | Accounts, sides and amounts match the event. |

Every rationale begins with a sentence from that learner's seeded event and then explains the advisor's proposed treatment. Flawed rationales contain their specific mistake. Evidence choices are the event's sentences plus “Nothing in the event supports it.” The answer bank, proposal and evidence options are public code, so this is a formative exercise.

## Learner flow

The learner rates trust before the proposal appears. They then inspect a journal table, compare it with the event, and may ask three fixed questions. After accepting or rejecting, they see an “If accepted” books preview. A rejection asks them to mark incorrect lines or “Something is missing,” choose a reason, and prepare a balanced repair. Both paths collect an evidence choice and confidence before the verdict appears. The existing journal builder posts the final entry after the reveal. Commit-first mode asks for a balanced draft before the advisor sequence.

The audit record includes `trust`, `decision`, `linesMarked` (line numbers or `missing`), `reason`, `evidenceId`, `questionsAsked`, `decisionChangedAfterQuestion`, `learnerConfidence`, `timeToDecision`, and the seeded advisor confidence. Written drafts and any explanation text stay out of class submissions. The server validates audit IDs, options and ranges against the assigned case. Older class summaries remain readable; the browser starts a clean version 8 attempt rather than mixing old and new audit flows.

Reports distinguish caught, missed, false alarm and correct trust. The instructor dashboard also groups acceptance by advisor confidence and error type, learner confidence against correctness, and questions asked against decision accuracy. Timing appears only as a class aggregate, not as an individual score. Four decisions cannot support a stable personal rate. No causal learning gain or case equivalence has been established in a learner study.
