# ScopeLens

**Evidence before agreement.** A source-linked scope workspace by ByteCoders.

ScopeLens turns client messages into reviewable requirements, exclusions and questions, brings client answers back for explicit review, and records precise scope versions. Local analysis works without an AI account. n8n and Adaption are optional experiments, not product dependencies.

## Run it

Use Node.js **22.23.2 or newer** and npm:

```sh
npm ci --legacy-peer-deps
npm run dev
```

Open [localhost:3000/workspace](http://127.0.0.1:3000/workspace). Try the clearly fictional Lumina sample, or select **New project**. No provider key is required. `zip` is required for the source archive (preinstalled on this development Mac; install it on other hosts).

For a local production build:

```sh
npm run build
npm start
```

Project storage starts automatically in private `.scopelens/workspace.sqlite`. Keep the accompanying `.key` file with the database. Both are ignored by Git and excluded from `/source.zip`. Node's experimental built-in SQLite warning is expected. Data is not encrypted at rest; use a private disk/volume and export backups before clearing cookies or changing machines.

Production releases target [ScopeLens on Vercel](https://scopelens-app.vercel.app/workspace). Source pushes do not auto-publish: `vercel.json` keeps automatic Git deployments disabled. The Vercel runtime uses a **private Blob-backed SQLite snapshot**, with fresh reads and conditional ETag writes to reject concurrent overwrites. Local development still uses the private `.scopelens` directory. No optional AI account is needed. [Hosted storage design and limits](docs/VERCEL_STORAGE.md).

## What to do next

The workspace shows one **Your next step** action: capture a real brief, inspect uncovered source passages, resolve conflicts, review pending replies/evidence, then record a baseline. The fictional example is clearly labeled. Client answers remain pending until the builder reviews them; the prompt refreshes when replies arrive.

## The complete journey

1. **Capture:** paste a brief or import PDF/TXT/MD/EML. For supported WhatsApp exports, email chains or labeled messages, preview the split and confirm every sender role before local analysis. Unknown names are never automatically treated as client agreement. Complete pasted originals and exact body ranges are retained. Limits: 5,000 combined body characters and 50 messages.
2. **Inspect:** first check uncovered source passages in Conversation. Mark actual background as context or flag a passage for clarification; flagged passages stay Unclear. Baselines are blocked until these passages are reviewed. Literal coverage is not an accuracy score. Then use Decision graph and Evidence ledger. Source quotes retain UTF-16 offsets and message attribution. Background context and builder suggestions stay separate from client scope. Confirmed means explicitly stated, not authenticated agreement.
3. **Reconcile:** add a message in Conversation. Supported conflicting budgets, deadlines and inclusion/exclusion decisions appear together. Keep earlier, use later or ask again explicitly. Source changes reset working approvals/review and revoke old question links; earlier baselines remain intact.
4. **Clarify:** review the top five suggested questions, edit/select them, then create a hosted client link. Open it in another browser: send partial answers or “Not sure yet.” Refresh replies in the builder workspace. Apply or reject each response after review. A response never changes a baseline automatically.
5. **Review:** mark each evidence item and open decision as reviewed. Unknown decisions may remain unknown. Save explicitly to retain working state.
6. **Baseline:** use Project brief to record a reviewed snapshot. The backend owns versions, checks revisions and rejects stale actions. Generic saves cannot rewrite approvals or earlier snapshots.
7. **Change:** in Scope guard, preview a follow-up. Select definite changes, review builder-entered fee/timing terms and a supplied approval record. Removing Contact from Home/Menu/Contact removes only Contact. Omission alone is not a removal. Discarding a preview leaves the baseline unchanged.
8. **Handoff:** export a styled client scope pack (HTML, printable to PDF), Markdown or a full private JSON backup. The client pack omits internal notes and full source messages; the evidence appendix still includes selected supporting quotations.

The portable answer-file handoff remains available as an offline fallback. `/processing` redirects to `/workspace`; it is no longer a separate product journey.

## Verify it

```sh
npm test
npm run eval:workspace
npm run build
npm run typecheck
```

With the server running on port 3000:

```sh
npm run smoke
```

For another localhost port:

```sh
SCOPELENS_SMOKE_URL=http://127.0.0.1:3279 npm run smoke
```

The synthetic HTTP smoke creates and deletes its own test project. It checks local extraction, private saves, question-only links, pending partial responses, reviewed baselines, exact changes, immutable history and link revocation. It makes no model calls. The manual GitHub Actions workflow contains the same principal checks; it is not automatically triggered and has not been run remotely.

See [verification results](docs/VERIFICATION.md), [reviewer guide](docs/REVIEWER_GUIDE.md), [API contract](docs/API.md), [architecture](docs/ARCHITECTURE.md), and [50-case evaluation](docs/workspace-evaluation.json). The fictional scenario labels are authored regression data, not independent human adjudication or measured general model accuracy. User sessions and live model measurements are explicitly pending. A separate 20-input holdout and blinded-review tooling are available through `npm run holdout:prepare` and `npm run eval:holdout`; [human annotation is still pending](docs/HOLDOUT_REVIEW.md), and no independent accuracy score is invented.

## Optional Gemini

Set `GEMINI_API_KEY` and optionally `GEMINI_MODEL` in `.env.local`; restart the server. Credentials remain server-side. Gemini extraction and image transcription use the existing routes, followed by source verification. Local mode does not call a model. Contact masking is partial; remove unauthorized confidential details yourself. Images are sent unmasked only after explicit action. Browser dictation can use the browser's speech service.

Gemini, n8n and Adaption live operations were not performed during this update. Keep paid-operation gates false. The [optional experiment setup](docs/PROCESSING_SETUP.md) is retained for reference; no training or client-data-upload path is part of the main workflow.

## Hosting

Vercel releases use the private hosted snapshot adapter described in [Vercel storage](docs/VERCEL_STORAGE.md). Local analysis, reviews and client handoff require no paid model. The Hobby allowance is finite: usage exhaustion can pause hosted storage. This release is a bounded hackathon deployment, not a high-throughput database design.

Native persistent Node/Compose hosting remains an alternative; Docker was not available on the implementation machine. Independent user sessions and holdout annotation remain pending.

## Backend and boundaries

- Next.js App Router, React, TypeScript, Zod, Google Gen AI SDK and local PDF.js extraction.
- Transactional SQLite with normalized source, requirement, evidence, snapshot, event, client-link, response, review and proposal records. Source-to-decision graphs are derived transparently from those records.
- Private HttpOnly/SameSite owner capability cookie; project isolation and optimistic revisions. This is browser-bound ownership, not email accounts or team authentication. Losing the cookie requires a private backup; do not claim authenticated client identity.
- Expiring/revocable question links, bounded bodies, duplicate-submission handling, command idempotency, stale-proposal checks and backend-generated baselines.
- No trained GNN, custom-trained model, legal signature, autonomous email agent, automatic pricing, project marketplace or measured delivery prediction is claimed. Dependencies/impact checks are rule-based planning suggestions.
- The import preview recognizes common WhatsApp timestamp exports, From/On-wrote email boundaries and explicit sender labels. Users must check roles and boundaries; unsupported formats can be kept as one original message. Conflict detection remains heuristic English matching, not universal conversation understanding. Fixed page-name decomposition is conservative; unsupported removals require clarification.

## License

AGPL-3.0-only. Required license and authorship notices for included code are retained in `LICENSE`, `licenses/` and `THIRD_PARTY_NOTICES.md`. `/source.zip` contains the application source, tests and documentation; private environment files and runtime databases are excluded.

The exact three Round 3 commitments are [recorded here](docs/ROUND3_COMMITMENTS.md). See [implementation status](docs/IMPLEMENTATION_STATUS.md) for what works locally and what remains to verify externally.
