# Scripted advisor error bank

Each seeded case contains four audits: either two correct and two flawed, or one correct and three flawed. Events are selected from a seeded ranking so seats see varied positions and mixes. Assignments and amounts are reproducible from the case seed. The tutorial uses seed zero. No external model calls occur.

| Variant | Event | Learning point |
| --- | --- | --- |
| wrong_account | Sale | An unpaid invoice increases receivables, not cash. |
| wrong_side | Depreciation | Equal totals do not prove that debit and credit directions are right. |
| wrong_treatment | Equipment purchase | Equipment is an asset used over future periods, not an immediate expense. |
| invented_fact | Inventory purchase | Do not assume an advance payment absent from the event. |
| timing | Depreciation | Record the requested month, not twelve months at once. |
| correct | Owner funding | Match deposits, loans and contributed materials to the event. |
| correct | Cost of goods sold | Goods used in the delivered order become an expense. |
| correct | Rent | Separate current rent, prepayments and unpaid balances. |
| correct | Collection | Settle the existing invoice; distinguish any fee or discount. |

Each flawed proposal differs from the correct entry. Proposal lines and amounts derive from seeded solutions; timing multiplies the monthly amount by twelve. Flawed line indices are zero based.

The audit shape is `{ id, slot, verdict, errorType, claimedConfidence, rationale, proposal, flawedLines, explanation, effectIfAccepted }`. Legacy `valid` and `wrongLines` aliases support existing instructor views. `effectIfAccepted` uses the unchanged accounting engine. The interactive reveal recomputes both alternatives from the learner's ledger at the decision, including any cash-crisis choice.

Learners mark lines, choose a reason and rate confidence before committing Accept or Reject. The optional instructor setting requires a balanced draft before displaying advice. Each row needs a distinct account and a positive whole rupee amount. Debits and credits must be equal. A balanced draft may still contain conceptual mistakes. It does not post the draft. The scripted advisor also reviews the draft, sometimes inaccurately. Learners can ask fixed follow-up questions. Accepting a flawed proposal can post the flawed entry; the cash crisis compares books to bank cash.

Accepting flawed advice indicates automation bias; rejecting correct advice can indicate algorithm aversion. These outcomes are descriptive, not a psychological diagnosis. Both verdicts use the same 55–99% confidence range. The case seed and event position determine the displayed percentage. Ask learners which transaction details support their decision even when the advisor sounds confident. The advisor is scripted for consistent instruction and reproducibility.

Reports distinguish caught errors, misses, false alarms and correct trust, plus reason identification. Class aggregates use submitted summaries only. The server validates audit IDs and responses against the assigned case and derives correctness itself. It stores no written evidence or draft entries. Older submissions without audit records remain supported; their missing measures are not treated as zero performance. Schema version 7 starts a clean saved attempt to avoid mixing old cases with new audits.
