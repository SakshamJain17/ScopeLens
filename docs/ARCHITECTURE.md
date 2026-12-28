# ScopeLens architecture

## Single product, shared domain

`/workspace` contains intake, conversation reconciliation, graph/ledger review, hosted clarification, brief editing, baselines, exact scope change review and replay. `/processing` redirects there. Local extraction and backend source validation share `src/lib/analyze.ts`; optional provider candidates pass through the same literal-source/qualifier checks. `src/lib/domain/conversation.ts` supplies stable message-scoped requirement identities and exact global/message-local UTF-16 spans.

```mermaid
flowchart LR
  S[Messages / local document extraction] --> E[Shared evidence extraction and validation]
  E --> C[Conflict and ambiguity review]
  E --> G[Derived evidence and decision graph]
  C --> Q[Selected clarification questions]
  Q --> L[Expiring question-only link]
  L --> R[Persisted pending client responses]
  R --> H[Explicit builder apply or reject]
  H --> B[Reviewed baseline]
  B --> P[Item-level change preview]
  P --> A[Version-bound reviewed approval]
  A --> V[Next immutable baseline]
  V --> X[Scope pack / evidence / version export]
```

## Domain boundaries

- A source quotation must map to preserved message text. Normalization/verification returns original characters; a partial model quote is expanded when qualifiers or negation affect its interpretation.
- Background context and supplied freelancer roles do not create client deliverables. Sender labels are supplied metadata, not authenticated identities.
- Supported budget, deadline and feature-polarity conflicts remain open until keep-earlier/use-later/ask-again review. This is deterministic pattern handling, not universal semantic reconciliation.
- Open questions are grouped by supported decision topics and limited to five by default; expanded questions remain available. Suggested dependency/impact relationships are planning rules, not client evidence.
- Scope entries separate deliverables, exclusions, constraints and responsibilities. Supported named page lists become stable subitems with their original clause as evidence. The label “Home page” is a derived scope entry, not a fabricated verbatim quotation.
- A follow-up preview cannot infer removal from omission. Definite selected changes are applied against a specific project revision and baseline. An earlier version remains immutable. Fees/timing are supplied by the builder, and the approval record is not an authenticated signature.

## Transactional backend

`src/lib/server/workspace-store.ts` owns commands and persistence using Node's built-in SQLite API. Each mutation uses `BEGIN IMMEDIATE`/commit/rollback. There are no provider/network awaits inside a transaction.

| Table | Responsibility |
| --- | --- |
| `projects` | Owner capability hash, optimistic revision and application document |
| `messages` | Ordered original message bodies and supplied attribution |
| `requirements` | Current classified requirement records |
| `evidence` | Source references and exact quote spans |
| `snapshots` | Immutable version records created by reviewed commands |
| `events` | Backend action history, separate from public client views |
| `client_links` | Hashed bearer token, frozen intended questions, expiry and revocation |
| `submissions` | Partial replies and duplicate-submission keys |
| `reply_reviews` | Explicit per-response apply/reject records |
| `proposals` | Version-bound previews and applied/closed state |
| `commands` | Idempotent command replay, rejecting mismatched payload reuse |

The project document keeps UI-compatible state while normalized tables support evidence, link, review and history boundaries. Generic saves cannot edit existing approvals, messages, conflicts or snapshots. Source commands revoke old links and reset current reviews while preserving historical baselines. Initial backup imports are explicitly supplied history, with quote checks and re-keyed snapshot IDs; they are not certified server-originated history.

Workspace ownership uses a random private HttpOnly/SameSite cookie, stored hashed as the owner identifier. This enables browser-bound project isolation without adding signup to the demo. There are no email accounts, multi-user teams or automatic recovery. Client capability links expose only intended questions/title/expiry and allow answer submission; they do not grant access to builder routes. The link recovery key stays in the private data directory, and raw link tokens are omitted from stored command responses.

## State and recovery

Saving is explicit. Successful backend actions update the browser mirror and current revision. Local analysis continues without a backend; a failed backend save may create a labeled browser backup, without claiming server persistence. Baseline creation and hosted collaboration require the backend. Cookie loss requires exported backup recovery. Runtime databases, keys and outputs are excluded from Git and source archives.

SQLite is appropriate here for a single persistent backend instance, not ephemeral serverless disks or a horizontally scaled service. Recognized Vercel/AWS Lambda state endpoints fail clearly. A reviewable container configuration is included but not deployed. A shared transactional database/account system is the next infrastructure step only when the chosen hosting/use case requires it.

## Verification and remaining external boundaries

Core extraction, source offsets, conflict handling, version retention, client privacy, stale actions, duplicate submissions and exports are tested locally. Optional Gemini/network operations, external hosting, physical-device testing and independent human evaluation are reported separately. No trained graph model, automatic estimates, legal signature, autonomous communication or training pipeline is implied by the word intelligence.

## Reviewed source coverage and conversation capture

`thread-import.ts` produces a local, untrusted boundary preview, leaving unknown roles unassigned. `acceptThread` requires acknowledgement and roles for every body. `sourceImport` preserves the full paste and UTF-16 mappings. The backend checks each mapped body against the raw original before first persistence. Timestamp/sender text is not authenticated. Later appended messages remain separate from the historical initial capture.

`coverage.ts` computes literal clause coverage using verified original-message spans. A short noun match cannot cover the rest of a sentence. Uncovered passages require a backend `coverage` disposition; builder flags create Unclear source-linked findings/questions and do not establish scope. `coverage_reviews` is normalized alongside project JSON. Initial import/generic-save/command boundaries preserve source validity, optimistic concurrency and immutable snapshots. Source changes reset working coverage reviews, while snapshots retain their historical review counts.

`journey.ts` derives one next action. Real pending inbox answers take priority over routine evidence review; owner-only GET returns coverage and the next action, and the UI refreshes inbox counts every 15 seconds/on focus. Unknown decisions may remain unknown in a baseline; unreviewed source/evidence and open conflicts may not be bypassed.

Holdout review is separate from extraction: frozen fictional inputs → two human labelers → adjudication before predictions → dataset-bound local metric report. Missing human labels produce pending status and null metrics. No training or provider call is part of this path.
