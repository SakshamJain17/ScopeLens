# Verification record

No source repository's test counts, user research or benchmark results are inherited as ScopeLens evidence.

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
