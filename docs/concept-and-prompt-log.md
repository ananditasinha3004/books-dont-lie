# Concept note and AI content record

The learner audits a **scripted case advisor**. It does not call a live model. Scripted proposals let every learner, instructor, and automated test reproduce the same evidence and correct answer from a seed. This supports classroom debrief and avoids changing advice midway through a course. The product teaches that confident AI advice can be right or wrong; learners must inspect each journal line against the event.

The case generator builds seven three-way transaction templates (owner and loan funding, equipment funding, inventory payment, sale collection, rent payment, materials used, and collection discount). It moves only independent early transactions; equipment still precedes depreciation, inventory precedes consumption, sale precedes collection, and the cash crisis occurs before final collection. Audits draw from wrong account, wrong side, wrong amount, correct rationale with wrong entry, and correct entry patterns. The learner identifies a suspect line and writes a reason.

## Prompt and verification record

The original submission includes a `Prompt-log.docx`. Its exact model prompts and responses are not available as structured source in this repository, so this note does not claim specific model output or invent an audit trail. The current templates and flawed advice are maintained in `src/lib/cases.js`. Their validity is checked mechanically with `entriesMatch`, balance and solvability assertions in `tests/cases.test.js`, including all 2,187 combinations across five seeds. Editorial review is still needed before claiming empirical equivalence among cases or learning impact.

For future model assisted revisions, record the date, model, full prompt, generated text, human edits, and the seed or template IDs tested here. A useful prompt asks for a plausible but flawed entry in one named error category, with an explanation that sounds confident without adding unsupported transaction facts. Independently verify the resulting proposal against the accounting solution; do not treat the model's explanation as the answer key.
