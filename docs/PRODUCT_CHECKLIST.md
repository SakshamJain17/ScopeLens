# ScopeLens product checklist

## Implemented and checked

- [x] Public production website at https://scopelens-app.vercel.app.
- [x] Interactive magnifying-glass landing page and direct Enter Dashboard action.
- [x] One brief, non-musical shutter sound on entry, with a sound toggle. Audio is unlocked by the entry click and played when the workspace mounts. Browser restrictions can silence it without blocking entry.
- [x] Black-and-white dashboard with text-first actions and no decorative action arrows.
- [x] Simplified navigation without Settings or visible Source & credits links; server-only Gemini configuration.
- [x] Lumina Studio explicitly explained as a fictional example project.
- [x] Key-free local request analysis with confirmed, unclear and missing decisions.
- [x] Exact source quotations, character offsets and evidence inspection.
- [x] Interactive evidence/decision graph and ledger filters.
- [x] Editable immediate brief and deliverables checklist.
- [x] Prioritized editable client questions and friendly/formal message composition.
- [x] Question-only client link and answer JSON handoff.
- [x] Pending answer review, uncertainty handling and earlier/pending wording comparison.
- [x] Explicit brief regeneration after reviewed answers.
- [x] Baselines, follow-up comparison, exclusion reversals, reviewed change proposals and replay.
- [x] Local PDF/text import, Markdown/clipboard/print-PDF export and JSON backup.
- [x] Explicit browser saves and saved-project reopening.
- [x] Responsive desktop/mobile layouts and reduced-motion support.
- [x] Source credits, license notices, build checks and the automated regression suite.

## Implemented but needs external configuration or further validation

- [ ] Successful real Gemini analysis: configure a valid GEMINI_API_KEY and verify key access/quota.
- [ ] Successful screenshot transcription: requires Gemini and a real image test.
- [ ] Physical microphone dictation: browser support and microphone permission needed.
- [ ] Representative customer documents and print-PDF layouts across browsers.
- [ ] Broader accessibility evaluation; current checks are not certification.
- [ ] Sound behavior across Safari, Chrome, headphones and muted devices.

## Submission and evaluation still needed

- [ ] Update the submission PDF with current screenshots, public URL and measured results.
- [ ] Verify official submission deadline, rules, allowed reuse and team contribution details.
- [ ] Run the promised 5–8 user sessions and evaluate 30–50 labeled requests.
- [ ] Record a three-minute demo with a fresh request, reviewed reply and scope change.
- [ ] Decide how judges receive access to the currently private GitHub repository.

## Three committed Round 3 improvements

See [Round 3 commitments](ROUND3_COMMITMENTS.md) for the exact scope and acceptance criteria.

- [x] Implemented locally: direct client clarification, pending replies and project isolation. External hosting pending.
- [x] Implemented locally: supported message-level reconciliation and conflict review.
- [x] Implemented locally: item-level versions and supported exact partial removal.

## Other useful next features, not implemented

- [ ] Cloud project storage and opt-in cross-device sync.
- [x] Direct replies implemented; portable answer files retained as an offline fallback.
- [ ] Accounts, project permissions and authenticated approvals.
- [ ] Human-evaluated multilingual extraction beyond current rules/provider behavior.
- [x] Supported deterministic conflict/partial-removal review; broader semantic coverage remains future work.
- [x] Explicit multi-message history with per-message provenance; document extraction remains local.
- [ ] Automated regression checks for the deployed site.

Cross-project knowledge graphs, custom-trained models, marketplaces, payment collection and project execution are not part of the current product. The graph is computed from reviewed project records; dependencies are planning suggestions.

## Current assessment

Engineering judgment, not a benchmark or predicted judging result: **8/10 as a hackathon MVP; 6/10 as a production service**. The local central workflow is connected and tested. Real provider validation, user evaluation, cloud durability and authenticated client collaboration remain the main gaps. The interface uses a single interactive product metaphor and a short entry flow; its effectiveness still needs user feedback.

## Unified release verification

See IMPLEMENTATION_STATUS.md and VERIFICATION.md for current backend, client handoff, exact versioning, exports and verification. Older numeric self-assessments above are historical engineering opinions, not current benchmark scores or predicted judging results. Independent research and deployment are not claimed complete.
