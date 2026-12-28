# ScopeLens workspace API

All project routes return `Cache-Control: no-store`; errors are `{error:string}` with 400/401/403/404/409/413/429 as appropriate. Bodies are bounded while streaming (project/command: 1 MB; client answer: 100 KB). State-changing browser requests require the same origin. These boundaries and capability ownership are not an email identity system.

| Route | Contract |
| --- | --- |
| `GET /api/health` | Local backend health; no secrets or project data |
| `GET /api/projects` | Establish private owner cookie and list that owner's projects |
| `POST /api/projects` | Save a validated Draft; server derives source-grounded initial analysis. Existing saves require current `serverRevision`; protected messages/conflicts/approvals/snapshots require commands |
| `GET /api/projects/:id` | Owner-only project, link metadata, pending submissions and reply reviews |
| `POST /api/projects/:id` | `{revision,requestId,payload}`; UUID request ID provides idempotent command replay; mismatched reuse rejected |
| `DELETE /api/projects/:id` | `{revision}`; stale deletion rejected; dependent records removed |
| `GET /api/client/:token` | Public bearer-token view: title, frozen intended questions and expiry only |
| `POST /api/client/:token` | `{requestId,answers:[{questionId,answer}]}`; partial answers allowed; duplicate identical request id acknowledged, changed content rejected; no automatic fact promotion |

Project commands:

| `payload.action` | Required fields and effect |
| --- | --- |
| `messages` | `messages` with stable IDs, role, sender label, text and supplied/null time. Reconcile, reset working review/answers, revoke links, preserve baselines |
| `resolve` | `conflictId`, `resolution`: keep-earlier/use-later/ask-again. Preserve competing source messages |
| `answer` | `itemId`, `answer`, `reviewed:true`. Builder records an actual supplied answer; uncertainty remains open |
| `reviewReply` | `submissionId`, `questionId`, `decision`: apply/reject, `reviewed:true`. Apply only the exact stored response; rejected replies remain recorded without changing scope |
| `reopen` | `itemId`; remove working answer approval |
| `baseline` | `reviewed:true`, optional reason. Every finding/open decision must be in saved `reviewedIds`; open conflicts must first be reviewed. Backend generates immutable snapshot |
| `link` | Valid open `questionIds`, `hours` 1–168. At most 20 active links per project; only intended question text/title shared |
| `revoke` | `linkId`; deny subsequent client access |
| `proposal` | `text` 3–5,000 chars. Store a preview bound to current revision and baseline; does not change baseline |
| `applyProposal` | `proposalId`, definite `selected` delta IDs, supplied `approval`, builder `fee`/`timing`, `reviewed:true`. Reject stale/closed/uncertain requests and preserve previous versions |

Explicit save updates editable title, notes, question edits, answers, brief, checklist and review progress. Editing frozen question wording revokes active links. Existing source facts and snapshots cannot be supplied as arbitrary updated objects through generic save. Initial private backup imports are labeled supplied history and checked for literal source evidence; they are not certified as server-originated approvals.

Limits: 100 projects per owner; 50 source messages/5,000 combined source characters; 50 baselines; 30 questions/link; 30 submissions/link; 2,000 characters/client answer. Cookie loss requires exported backup. There is no cloud account sync/recovery, authenticated client signature or automatic mail sending.

Existing `/api/analyze` and `/api/transcribe` remain supported. Local analysis uses no provider. Optional experimental `/api/jobs` routes remain disabled in production unless explicitly configured; `/processing` redirects to the main workspace.

## Guided source review and capture

`GET /api/projects/:id` additionally returns literal `coverage` passages and a derived `nextAction`, scoped to the owner. Coverage describes exact message spans and does not measure semantic completeness.

`coverage` command payload: `{ action: "coverage", segmentId, decision: "context" | "clarify", category?: "deliverable" | "constraint" | "responsibility" | "other", reviewed: true }`. It targets an uncovered/current passage derived by the backend; caller-supplied quotations/offsets are not used. Clarification creates an Unclear finding and a source-linked question for client messages. A builder/context message cannot become a client commitment. Moving a passage back to context removes its pending manual finding/answer, invalidates links, and leaves existing snapshots immutable. Commands are revision checked and idempotent; coverage records are normalized in `coverage_reviews`.

Baselines reject unreviewed coverage passages as well as unreviewed findings and unresolved conflicts. Snapshot `sourceReview` records literal-review counts. Generic saves cannot replace `coverageReviews` or `sourceImport`.

A reviewed import stores `sourceImport` with `format`, complete `rawText`, `reviewed: true`, and message-to-original UTF-16 `ranges`. The backend checks body equality, bounds, duplicate mappings and overlap. The acknowledgement is a builder-supplied review assertion, not an authenticated identity or proof of human inspection. Existing source messages and subsequent additions retain stable IDs. The raw import is historical evidence for the originally captured messages; later appended messages are separate source records.

## Hosted runtime

Core project/client routes now use `workspaceOperation`: native persistent SQLite locally, private Blob-backed snapshots on Vercel. The same schemas, owner checks, commands and validation run in both. A conditional publication conflict returns 409 and requires reload; temporary function disk never counts as a successful hosted save. Health schemaVersion 4 names the current storage adapter. See `VERCEL_STORAGE.md`.
