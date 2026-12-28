# Independent holdout workflow — human review pending

`eval/holdout-inputs.json` contains 20 fresh fictional inputs with no expected labels. They are separate from the 50 development regressions. The new holdout is not yet independently reviewed, a training set, or evidence of general model accuracy.

1. Run `npm run holdout:prepare`. It writes an input-only reviewer packet and blank annotation template to private `output/holdout/`. Keep app predictions hidden from reviewers until labels are frozen.
2. Recruit two reviewers who did not implement the extraction logic. Both label exact source phrases for exclusions, tentative requirements and background context independently. An empty array means they reviewed that category and found no targets; it must not be used to skip review. Keep their separate originals.
3. Resolve disagreements before viewing app output. The adjudicated file includes every case, two distinct anonymous reviewer IDs, an independence attestation and actual adjudication notes. Labels must be exact source substrings. The dataset SHA-256 binds annotations to the original frozen input file. The application cannot authenticate the reviewers or their claimed independence.
4. Run `SCOPELENS_HOLDOUT_ANNOTATIONS=/private/path/adjudicated.json npm run eval:holdout`. No external model is called. It reports exclusion recall with denominators, tentative/context false confirmations, source-span fidelity and exact duplicate questions. This does not measure semantic question usefulness, universal accuracy or live-model latency. Record human observations separately.
5. Without annotations, `npm run eval:holdout` writes **pending-independent-review**, zero measured cases and null accuracy metrics to `docs/holdout-status.json`. Never replace missing human work with model-generated labels and call it independent.

Fictional role mappings for two imported-thread cases are supplied as scenario setup, not inferred identity. Preserve failures in a report; do not relabel the holdout to fit the application. Changes to the frozen dataset invalidate old annotations. Keep personally identifying reviewer information outside Git.
