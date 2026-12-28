# ScopeLens implementation status

## Guided source-review release

Implemented: a single next-action card driven by source coverage, conflicts, pending client answers and evidence review; live inbox counts refresh every 15 seconds and on window focus. Source coverage displays literal passages not fully represented in findings. Backend commands persist context/clarification dispositions, forbid generic rewrites, create Unclear manual findings and block baselines/version changes on uncovered source. Snapshots record review counts.

Conversation imports now preview common WhatsApp/email/labeled boundaries, require explicit role/boundary acknowledgement, preserve raw text and validate exact message ranges. Names alone never establish roles. Client-only source text drives checklist selection; builder suggestions cannot select an unrelated client checklist.

The independent evaluation path has 20 new input-only fictional cases, blank reviewer packets, dataset-bound annotation validation and honest pending/null metrics until human labels are supplied. Fresh-user task sheets and persistent hosting/Compose instructions are prepared. The workflow is now deployed on Vercel; independent human evaluation remains outstanding. See `DEPLOYMENT.md`.

## Unified workspace release

The full P0/P1/P2 checklist is implemented in source and locally verifiable through `/workspace`. `/processing` redirects to it. The existing homepage, local/Gemini paths, graph, ledger, document import, dictation feature detection, portable backups/answer files and replay remain available. This document distinguishes implementation from external verification.

| Requested area | Current implementation | Verification / boundary |
| --- | --- | --- |
| Shared safer extraction | Qualifier/negation context, non-feature exclusions, background separation and reviewed negative replies | Shared local/compiler tests and fictional scenarios; heuristic English coverage |
| Consistent state | Stable message-scoped IDs, normalized transactional backend, owner isolation, review progress, immutable snapshots, optimistic revisions and command idempotency | Store/API tests and local HTTP smoke; browser-bound ownership, not email accounts |
| Hosted clarification | Frozen question-only links, expiry/revocation, partial submissions, undecided answers, explicit per-response apply/reject | Separate local builder/client browsers and API tests; public Vercel workflow verified |
| Conversation reconciliation | Supplied roles/times, exact per-message/global spans, duplicate suppression, supported budget/date/polarity conflicts and explicit resolutions | Labeled conversation tests; labels not authenticated and general semantic understanding not claimed |
| Precise versions | Stable scope entries, supported page decomposition, exact removal, exclusion reversals, selected changes, stale proposal rejection, version comparison | Domain/store/smoke tests; ambiguous/unsupported targets require clarification |
| Change impact | Existing evidence links plus affected decisions and labeled acceptance/ownership planning suggestions | Deterministic rule guidance; no automatic fees, delivery prediction or inferred commitment |
| Question quality | Supported topic grouping and five default questions, editable/expandable list | Duplicate-topic regression checks; full semantic usefulness needs user study |
| Usability | Guided next actions, source/conversation view, simple client form, review counters, recovery, mobile layouts | Automated browser checks; independent user sessions pending |
| Scope pack | Styled escaped HTML printable to PDF, Markdown, inclusions/exclusions/open decisions/versions/evidence | Export tests and browser download; broad physical/printer compatibility unverified |
| Documentation | Updated README, architecture, API, setup, reviewer map, user-study protocol, source and evaluation manifests | Local checks; no invented interviews, accuracy claims or remote CI/deployment |

## Backend delivery

`src/lib/server/workspace-store.ts` owns persistent project commands using a single SQLite transaction per state transition. Source/evidence, requirement, baseline, event, link, submission, reply review, proposal and command tables are real application state. Generic updates cannot rewrite protected state. Owner capability cookies isolate browser workspaces; public client tokens expose only intended questions/title/expiry. Full backup imports remain explicitly supplied historical records, not authenticated server history.

`/api/projects`, `/api/projects/:id`, `/api/client/:token` and `/api/health` form the state API. Runtime files live outside `public/`, are ignored by Git and excluded from the source archive. Direct local-disk storage is refused on ephemeral runtimes. Vercel now routes core workspace/client operations through a private Blob snapshot adapter with fresh reads, temporary SQLite execution and conditional publication; native persistent single-instance hosting remains supported.

## Optional providers and old preview

Gemini extraction/image routes remain optional and server-keyed. The existing Adaption/n8n experiment code and inactive workflow are retained, but are not required by the main workflow and no paid gate was enabled. No live inference, training, dataset upload, service activation, tunnel or deployment occurred in this update.

## Evidence and limitations

See `VERIFICATION.md` for actual command/browser results and `workspace-evaluation.json` for 50 fictional scenario results. These are authored regressions, not independently adjudicated general accuracy. `THIRD_PARTY_NOTICES.md` and the included-code manifest retain attribution for adapted modules; competitive research is not part of the published product documentation.

A broader independent user evaluation and live provider test remain outstanding. The user-authorized Vercel deployment passed staged and public HTTP verification; see `DEPLOYMENT.md`. The exact three commitments are unchanged in `ROUND3_COMMITMENTS.md`; their external deployed completion criterion is not represented as finished by local code alone.
