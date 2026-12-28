# Verification record

No source repository's test counts, user research or benchmark results are inherited as ScopeLens evidence.

## Vercel production release — 28 December 2026

The user explicitly authorized deployment. The latest workflow is live at https://scopelens-app.vercel.app/workspace. **150 tests passed, one paid live-evaluation test skipped; typecheck/build passed.** The complete fictional HTTP smoke passed first against staged production and then the public production origin without Vercel login. Public database health is available; hosted state uses private Blob snapshot publication with strong ETag checks. See `DEPLOYMENT.md` for the deployment/commit, observed results, corrected staging issue and limits.

The new private store uses the existing Hobby allowance; no paid-plan upgrade, paid inference, training or n8n activation was performed. Independent human sessions/labels remain pending. Historical statements below about no external deployment refer to the earlier releases and are superseded by this production record.

## Guided source review and conversation capture — 28 December 2026

- `npm run check`: typecheck, **144 tests passed / one paid live-evaluation test intentionally skipped**, production build passed. Fifteen test files were discovered, fourteen passed and one was skipped. Existing local/provider/optional-job regressions remain included.
- `npm run eval:workspace`: 50/50 authored fictional scenarios passed; these remain development regressions, not an independent accuracy estimate.
- `npm run holdout:prepare` and `npm run eval:holdout`: passed. Twenty new input-only fictional cases and a blinded packet were prepared. `holdout-status.json` explicitly reports pending independent review, zero measured cases and null metrics. No human annotation or session result is fabricated.
- Expanded localhost production HTTP smoke: original extraction/client/baseline/change/revocation journey passed, followed by an uncovered passage, backend baseline rejection, an Unclear source-linked clarification, reviewed coverage counts and unchanged historical baseline. No external provider calls. Synthetic test project deleted afterward.
- Actual Chromium UI: fresh next-step prompt → WhatsApp import → analysis blocked with unassigned roles → explicitly assign client/builder roles and acknowledge boundaries → inspect uncovered packaging passage → flag as possible deliverable → verify Unclear finding → individually review findings → save reviewed v1. A reload restored the raw-source project, manual finding and baseline.
- Firefox 162 was installed locally through the Playwright browser installer. A separate Firefox client session opened the Chromium builder's question-only link, submitted a concrete deadline and an undecided reply; Chromium received them as pending, explicitly applied the deadline, and acknowledged the uncertain reply without confirming it. After reload, the next-step card directed the builder to pending responses. This establishes a local cross-engine handoff, not a remote multi-device deployment.
- A separate Firefox builder session created a fresh café brief. Its five visible questions contained no unrelated logo question after the checklist-selection fix. Builder suggestions no longer drive client project-type/checklist selection; related domain regressions pass.
- Mobile Chromium 390×844: viewport width = document width = 390 px. Desktop/mobile screenshots visually inspected. Checked Chromium and Firefox error/warning consoles: zero recorded messages. Artifacts: `output/playwright/guided-desktop.png`, `guided-mobile.png`, `guided-questions.png`, intentionally excluded from Git/source ZIP.
- Functional tests include original CRLF/body-range preservation, common WhatsApp/email parsing, role acknowledgement, empty/oversized import rejection, forged source/review rejection, partial-quote coverage, immutable historical review counts, protected generic saves and actual pending-answer prioritization. Literal coverage is not proof that semantic extraction is complete.

No paid hosting, service activation, provider inference, training, tunnel or deployment occurred. Docker/Compose is prepared but not run because Docker is unavailable on this machine. Native Node production run is verified. Real 5–8 unfamiliar-user sessions, two independent holdout reviewers and an approved persistent public deployment remain pending; see `FRESH_USER_TASKS.md`, `HOLDOUT_REVIEW.md` and `HOSTING_REVIEW.md`.

## Source hygiene and extraction hardening — 28 December 2026

- `npm test`: **131 passed, one paid live-evaluation test intentionally skipped**. Added three regressions for short feature quotes hiding a postfix exclusion or an open question, and one invariant test iterating 28 Unicode/whitespace combinations. These are authored tests, not independent model accuracy.
- Feature phrases in “Login is excluded” and “Online payments are out of scope” cannot become included deliverables from a cherry-picked model quote. “Can we add login?” stays open. All retained source spans still slice the original text exactly.
- Removed competitor-comparison/reference documents and their manifests from the published product tree and README. Included-code license texts, headers and attribution remain. No code was imported from the six additional repositories reviewed in this pass.
- Known credential-prefix, private-key and credential-URL pattern scan of 131 current text files and 171 reachable historical text blobs found no matches. Ignored local environment/runtime files were not read or published. This is a bounded pattern check, not proof of a complete security audit.
- `vercel.json` disables automatic Git deployments; GitHub source publication and application deployment remain separate. The manual-only Actions workflow was not activated. No model calls, training, paid-service activation or deployment were requested or performed.

## Unified workspace upgrade — 28 December 2026

These results supersede the historical feature status below. All briefs, messages and approval records used here were fictional fixtures.

- `npm run typecheck`: passed. `npm test`: **127 passed, 1 intentionally skipped**, across 13 files (12 passed, one paid live-evaluation file skipped). Domain, backend, API, existing engine/audio and optional-job tests are included. Node emits its expected experimental SQLite warning.
- `npm run build`: passed. New project/client/health routes and the unified workspace compiled successfully. `/processing` redirects to `/workspace`.
- `npm run eval:workspace`: 50/50 authored fictional scenarios passed, plus the report contract test. Local CPU p50 ~0.43 ms / p95 ~2.13 ms in the recorded run; external cost $0. These timings exclude browser/network/document ingestion and are not live-model latency. Independent human adjudication and general accuracy remain unmeasured. Raw measurements: `workspace-evaluation.json`.
- `SCOPELENS_SMOKE_URL=http://127.0.0.1:3279 npm run smoke`: passed against the production server. Local extraction → private save → question-only link → partial undecided response held pending → reviewed baseline → exact partial removal/exclusion reversal → immutable history → revocation. The synthetic smoke project was deleted afterward.
- Playwright Chromium, separate builder/client sessions: the client saw only title/questions/expiry, submitted “Not sure” and a concrete deadline, and the builder explicitly reviewed the deadline. The later reply-review API/UI separately applied the concrete response and rejected the undecided one. No response became a fact just by submission. Reload restored the backend project and v1.
- Actual scope UI: preview “Remove Contact and add online payments,” discard once, preview again, select both changes, supply fictional approval/fee/timing and record v2. Comparison shows Home/Menu/maintenance exclusion/deadline unchanged, Contact removed, payment exclusion reversed, with v1 retained. Latest version is selected automatically for comparison.
- Actual conversation UI: add client budgets ₹40,000 and ₹60,000, inspect both quoted messages and explicit open conflict, then choose Use later. No automatic last-message-wins decision occurred. Source changes warn about resetting working review and revoke prior question links, while retaining baseline history.
- Actual styled HTML scope-pack download inspected for included scope, exclusions, unresolved decisions, acceptance checks and evidence. Escaping/XSS is covered by domain tests. Browser-print behavior on physical printers remains unverified.
- Responsive browser check at 390×844: document width and viewport width both 390 px. Screenshots visually inspected. Browser error/warning console: zero recorded entries for the checked builder session. Artifacts are local under `output/playwright/unified-v2.png`, `unified-mobile.png`, and `unified-scope-pack.html`, intentionally excluded from Git/source ZIP.
- Store/API regressions cover cross-owner access, protected mutations, stale saves/proposals, duplicate commands/submissions, source grounding, uncertain replies, expiry/revocation, durable reload, deletion and repeated historical imports with distinct snapshot IDs. This is functional verification, not an independent security audit.

No provider inference, dataset upload, training, paid-service activation, remote CI, external client communication, tunnel or deployment occurred. The Dockerfile and manual-only CI workflow are prepared but not executed remotely. Existing public deployment remains an older build. Separate Chromium sessions do not establish Firefox/WebKit or physical-device compatibility; those checks and 5–8 independent fresh-user sessions remain pending under `USER_TESTING.md`.

## Historical verification records

## Focus entry update — 28 December 2026

- `npm test`: **32 tests passed across 4 files**. New Web Audio contract tests verify one-shot playback after arming, mute behavior and missing browser audio support. These use a mocked AudioContext and do not establish audible device playback.
- Desktop browser inspection confirmed pointer movement updates the magnifying glass position. The Enter Dashboard button opens `/workspace`; entry also works with sound disabled. No browser error entries were recorded during the checked entry.
- The black-and-white workspace keeps its working project tabs and uses text-first actions without decorative arrows.
- Mobile page width was measured at 390 px with a 390 px viewport. A small magnified-text wrapping issue was found and adjusted before publishing.
- System audio capture was unavailable for this model. Audible sound on actual speakers/headphones and cross-browser audio behavior remain unverified. System volume was not changed.
- No PDF was generated in this update. The three Round 3 commitments are recorded in `docs/ROUND3_COMMITMENTS.md` and are explicitly future work.

## Cinematic Noir update — 28 December 2026

- `npm test`: **29 tests passed across 3 files**, including the submitted café workflow, uncertain client answers, earlier/pending answer comparison, unsupported-claim removal and analysis API contracts.
- `npm run typecheck`: passed.
- `npm run build`: passed; homepage, workspace, analysis and transcription routes generated successfully. The production server runs at `http://127.0.0.1:3017`.
- Fresh production homepage and workspace visually inspected on desktop and at 390×844. Mobile document width and viewport width both measured 390 px. Mobile navigation opens and its workspace link works. Production browser error log was empty on the fresh checked tab.
- Real UI actions exercised café request analysis, uncertain-answer blocking, definite deadline application, explicit brief regeneration, baseline v1, payment-exclusion reversal, builder-entered proposal terms, synthetic reviewed approval and baseline v2 in Replay.
- A real JSON export was downloaded and inspected: baseline v1 retains the payment exclusion; baseline v2 includes the reviewed payment addition and no longer treats that exclusion as active; the supplied deadline remains in the brief.
- Screenshots: `output/playwright/noir-desktop.jpg`, `noir-mobile.jpg`, `noir-workspace-desktop.jpg`, `noir-workspace-mobile.jpg`, `noir-replay.jpg`. Export evidence: `noir-workflow-backup.json`.
- Server configuration reports `configured: false`. No successful real Gemini extraction or screenshot transcription is claimed. These require a valid key and quota. Physical microphone, public hosting and user research remain unverified/outstanding.

The records below describe the earlier build's verification and are retained as historical evidence.

## Earlier completed local checks

- `npm test`: **15 tests passed**. Cases cover exact quote offsets, unsupported model quote rejection, exclusions, nearby negation, vague timing, contextual ownership, conflicting budgets, Unicode boundaries, contact masking, evidence-edge semantics, exclusion reversals, impact-aware question ranking, Unicode question-link serialization, and same-origin handling when Next reconstructs an internal localhost URL.
- `npm run typecheck`: passed.
- `npm run build`: passed, including the final origin-check fix. The production server is running locally at `http://127.0.0.1:3017`; port 3000 was already occupied and was left alone.
- Dependency install/audit reported no known vulnerabilities in the installed dependency set. This is not a security audit.

## Rendered browser checks

Playwright CLI exercised the actual production build in Chromium, with desktop at 1440×1000 and mobile at 390×844. Screenshots were captured and visually inspected. At the mobile graph view, document width equaled viewport width (390 px); intentional graph overflow stayed within its scroll container. Compact navigation buttons have accessible names and graph nodes retain readable zoom rather than shrinking to fit the entire graph.

The tested workflows included:

1. Open the actual local analysis of the fictional Lumina request; inspect the graph, statuses and source evidence.
2. Record a concrete client launch-date answer, apply it, explicitly regenerate the brief, and verify the timeline includes that supplied date.
3. Record baseline v1, compare a sample follow-up, choose proposal dispositions, enter fee/timing text, record reviewed approval and verify baseline v2 exists.
4. Verify an explicit negative approval statement is blocked. In a positive exclusion-reversal case, verify the new payment addition reaches the brief and the prior payment exclusion is not retained as an active constraint; earlier snapshots remain available.
5. Save a project, open Saved projects and reopen it with both recorded scope versions.
6. Export a portable project JSON backup through an actual browser download.
7. Create a client question link and open the separate client form. Verify the private source-budget text is absent from the client view. Download an answer file and import it into the builder view as pending answers, without automatic approval.
8. Analyze a fresh synthetic Android booking request with the local engine and inspect its source-linked ledger.
9. Import a real, generated one-page PDF fixture using the bundled PDF.js worker; verify its text appears in the editable request field.
10. Exercise the missing-Gemini-key UI path after the origin fix: it displays the configuration error and preserves the original input.
11. Generate an actual browser-print PDF artifact with the print stylesheet. This checks generation; a full visual review of real-world exported PDFs is still necessary.

Initial normal-use page loads showed no browser console errors. The deliberate missing-key test generated an expected HTTP 503 console resource error. No live-provider success is claimed.

## API behavior observed

| Case | Observed status |
| --- | --- |
| Configuration status | 200, configured false; no key returned |
| Legitimate 127.0.0.1 browser origin with no key | 503 with actionable configuration message |
| Cross-origin request | 403 |
| Input shorter than the minimum | 400 |
| Request body over 32 KiB | 413 |
| Invalid image signature | 400 |
| Source archive download | 200, application/zip |

The source ZIP was inspected to confirm the app, lockfile and license notices are present and `.env.local` is absent.

## Local evidence artifacts

Screenshots and synthetic test artifacts are under `output/playwright/` in the working directory (intentionally excluded from the Git repository and public source ZIP):

- `desktop-final.png`, `mobile-final.png`
- `questions-desktop.png`, `scope-comparison.png`, `replay-desktop.png`
- `mobile-baseline-dialog.png`
- `workflow-backup.json`, `client-answers.json`, `import-fixture.pdf`, `brief-print.pdf`

## Important unverified integrations

- Real Gemini extraction and screenshot transcription require a valid user-supplied key. No live key was provided during implementation.
- Physical microphone and browser speech-provider recognition require device/browser permissions and have not been claimed as tested.
- No external deployment, cloud collaboration, authenticated approval or event-form submission has been performed.
- Browser-print PDF output and real-world documents require visual review by the user for their actual content.
- No broad accessibility certification, security certification, customer validation or quantitative real-world impact is claimed.

## Adaption / n8n processing preview (28 December 2026)

- `npm run typecheck`: passed.
- `npm test`: 48 passed; one paid live-evaluation test intentionally skipped. New tests cover persisted owner isolation, request idempotency, worker authentication, bounded retries, leases/stale results, review versions, unchanged uncertainty, baseline generation, daily live quota surviving deletion, streamed body bounds, private provider settings, and n8n job-ID-only transport.
- `npm run eval`: passed; 20 fictional cases, 22 labeled targets. Current compiler: 13/22 targets; new validator: 22/22. Exclusion targets: 2/6 → 6/6. Ambiguity targets: 4/9 → 9/9. False-confirmed ambiguity targets: 5 → 0. Unsupported source quotes and duplicate decision questions: zero in both. These are authored development regressions, not independently validated general accuracy.
- Local evaluation CPU timings: current p50 ~0.11 ms / p95 ~0.23 ms; new p50 ~0.18 ms / p95 ~0.34 ms in the recorded run. Both external costs $0. These do not measure provider, network, n8n, document parsing or total job latency. Raw per-case measurements are in `docs/extraction-evaluation.json`.
- `npm run eval:adaption`: estimate-only confirmed; returned unknown live price with rates unset, performed no inference. Adaption model catalog read succeeded but returned null prices.
- `npm run build`: passed with the new pages and API routes. Node emits its experimental SQLite warning; no dependency or framework upgrade was performed.
- Playwright against a localhost production build: paste → mock processing → source highlight → baseline blocked before review → review every finding and acknowledgement → save baseline. Conditional login remained Unclear. Reload restored the saved backend job and baseline; TXT file upload populated the source locally. Browser error/warning console was empty. Mobile viewport checked at 390×844; no physical-device claim is made.
- Inactive workflow JSON was checked structurally and its Code-node job-ID filtering executed locally. Native n8n Cloud import, workflow publication, live provider schema/usage compatibility, actual token prices, confidential-data contractual terms and paid end-to-end execution remain unverified.

No dataset upload, training, live inference, paid-service activation, tunnel, remote deployment or client communication was performed. The existing Vercel deployment was not changed. A persistent authenticated backend and explicit operation/cost approval remain prerequisites for live use; see `docs/PROCESSING_SETUP.md`.
