# Reviewer guide

## Start with working behavior

Run the repository using README instructions and open `/workspace`. Local analysis needs no model account. Verify the primary journey with a fresh fictional request, not just the supplied demo. The exact three commitments are in `ROUND3_COMMITMENTS.md`; current implementation and deployment limits are in `IMPLEMENTATION_STATUS.md`.

The Vercel release uses private durable snapshot storage; native local storage remains available. See `VERCEL_STORAGE.md` and the current deployment record. `npm run build` alone is not a deployment.

## Reproduce the evidence

1. `npm ci --legacy-peer-deps`
2. `npm test`
3. `npm run eval:workspace`
4. `npm run build` and `npm run typecheck`
5. `npm start` in one terminal, then `npm run smoke` in another.
6. Before baseline, inspect uncovered passages, flag a missed candidate and confirm it remains Unclear; verify the backend gate. Import a WhatsApp/email fixture and explicitly assign roles.
7. In separate builder/client browser sessions, exercise partial replies, an undecided answer, explicit apply/reject, reload, a reviewed baseline, exact partial removal, exclusion reversal and the version comparison/export.

The smoke script is localhost-only and makes no provider calls. Tests use isolated temporary/in-memory databases. Paid live evaluation remains deliberately skipped unless separately authorized/configured. The GitHub Actions workflow is manual only; it has not been launched remotely.

## Rubric-to-implementation map

| Area | Implementation | Reproducible evidence |
| --- | --- | --- |
| End-to-end journey / completeness | `Workspace.tsx`, domain modules, project/client routes | `scripts/smoke-http.mjs`, browser walkthrough, `projects.test.ts` |
| Technical depth / reliability | Transactional command service, normalized evidence, immutable versions, optimistic revisions and idempotency | `workspace-store.test.ts`, access/privacy/stale-command cases |
| Named improvement 1 | Expiring question-only links, partial pending replies and explicit apply/reject | `HostedClarification.tsx`, `HostedClientForm.tsx`, store/API tests |
| Named improvement 2 | Message-level roles/spans, duplicate handling and explicit conflict resolution | `conversation.ts`, `domain.test.ts`, labeled scenario evaluation |
| Named improvement 3 | Stable scope entries, exact partial removals, exclusion reversals and revision-bound approval | `scope.ts`, `ScopeVersionPanel.tsx`, immutable baseline tests |
| Usability / real-world fit | One next action, source coverage, sender-confirmation preview, five suggested questions and a simple client view | `coverage-import.test.ts`, guided browser checks; independent user sessions remain pending |
| Documentation / roadmap | README, architecture, API, setup, reviewer guide, acceptance/limitation matrix and user-study protocol | Fresh-machine instructions; no fabricated interviews or benchmark claims |

The evaluation file contains 50 fictional labeled scenarios with an explicit authoring disclosure. Passing every scenario is not a claim of universal accuracy, independent human adjudication or superiority over a competitor's different dataset. Read individual cases and limitations before drawing conclusions.

## Suggested challenge input

```text
Client (Maya): Build Home, Menu and Contact pages. No online payments. No maintenance. If approved, add login.
Freelancer (Alex): Add a booking dashboard.
Client (Maya): Project budget is INR 40000.
Client (Maya): Project budget is INR 60000.
```

Check that the builder suggestion is not included, login stays uncertain, exclusions survive, budgets conflict until reviewed, and every quote opens its own source message. Ask a client to answer only some questions. After review, record baseline v1 and preview `Remove Contact and add online payments.` Discard first. Then review selected changes and supplied approval/terms, apply v2 and compare both versions. Home and Menu must remain.

## What this release does not prove

It does not establish actual client identity, legal signature validity, production multi-tenant account security, independently measured multilingual/model accuracy or real delivery-cost prediction. No paid provider/service/workflow was activated and no new deployment was made. Hosting, independent users and live providers need their own evidence. Existing code/ideas and AI assistance remain disclosed in THIRD_PARTY_NOTICES.md and source manifests.

## Independent checks prepared for humans

Use `docs/FRESH_USER_TASKS.md` without giving participants a walkthrough. The new 20-case input-only holdout is separate from development regressions: `npm run holdout:prepare` creates a blinded packet; `npm run eval:holdout` reports pending status without human annotations. See `HOLDOUT_REVIEW.md`. Neither authored fixtures nor browser automation count as independent human research.
