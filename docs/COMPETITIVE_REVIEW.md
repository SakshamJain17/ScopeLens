# ScopeLens comparison and recommendation

> Historical pre-implementation comparison. The unified workspace, hosted pending replies, message reconciliation, exact versions, impact explanations and scope pack are now implemented locally. See [implementation status](IMPLEMENTATION_STATUS.md) and [verification](VERIFICATION.md) for current evidence. Competitor snapshots have not been re-audited after this upgrade; no new ranking or “10×” claim is made.

Reviewed 28 December 2026. This is a recommendation, not a change to the recorded Round 3 commitments or an assertion of likely judging scores.

## Recommendation

Proceed without making n8n or Adaption dependencies of the hackathon product. ScopeLens already has enough technology to build a strong entry: local extraction, an optional Gemini adapter, source verification, a graph, reviewed answers, baselines and scope changes. The highest-value work is completing the three recorded improvements inside one understandable workflow.

ScopeLens is not currently demonstrably 10× stronger than the best references. It has a coherent evidence-led foundation, but several repositories contain deeper collaboration, reconciliation, versioning, simulation or evaluation implementations. More integrations would not resolve those gaps. A substantial advantage would come from a judge completing a realistic, difficult scope decision without assistance and seeing why every decision is trustworthy.

The previous integration pass strengthened backend plumbing and a separate processing preview. Under the supplied judging rubric, integrating those benefits into the main product deserves higher priority than expanding that preview. This review makes that priority explicit; it does not claim that further implementation is finished.

## Review coverage and limits

There are **18 unique repositories**: nine earlier references plus eleven recent references, with AKATSUKI and BroWeCooked overlapping. All 18 repository trees were retrieved. Available READMEs and selected extraction, state, API, persistence, reconciliation, versioning and test files were inspected. `Tejareddy-123-la/Brief_Ready` exposes only README and LICENSE. CodeAstra has no root README in the fetched tree; its actual source and implementation reports were used instead.

The [review manifest](competitive-review-manifest.json) records tree identifiers and individual fetched file blobs. A file listed as unavailable was not treated as inspected. This is a static source review, not an exhaustive line-by-line audit, common-dataset benchmark, production security assessment or live deployment verification. No competitor dependencies, model calls, cloud services or email operations were run. Their benchmark numbers and deployment claims have not been independently reproduced. File counts, test counts and README length were not used as a quality ranking.

## All repositories compared

“Mature” below describes implementation depth visible in source, not certified production readiness. The comparison column is engineering judgment about the inspected areas.

| Repository | Implementation observed | Comparison with ScopeLens |
| --- | --- | --- |
| [Aman / Cybertron](https://github.com/Aman-2311/briefready-cybertron) | Substantial brief-to-change-control workflow. Scope proposal validation, version snapshots and page-specific reconciliation are implemented. | A serious direct competitor; its detailed scope versioning is a stronger reference than our current sentence-level partial-removal handling. |
| [John Varghese](https://github.com/John-Varghese-EH/BriefReady) | Hybrid immediate/local plus verified AI lifecycle; large verifier; actual Linear, Notion and Jira adapter request code. Extension/import modules also exist. | Broader capture/handoff implementation. Our connected decision explanation could be clearer, but that advantage needs user demonstration rather than assertion. |
| [Shreya Singh](https://github.com/ShreyaSingh0210/BriefReady) | Private workspace and client invitation endpoints, reply review, retention actions, provider orchestration and isolation tests. | Deeper direct client collaboration than our answer-file handoff. Live mail/database configuration remains a separate question. |
| [Tejareddy / AKATSUKI](https://github.com/Tejareddy-123-la/Brief-Ready-AKATSUKI) | Parallel extractor/probe stages, verified reply reconciliation, conservative labeling, gold fixtures, independent annotation files and evaluation tooling. | More developed evaluation and ambiguity/reconciliation machinery. Our newly authored 20-case regression set does not establish superiority over it. |
| [ggoswami777](https://github.com/ggoswami777/BriefReady) | PostgreSQL workspace transactions, optimistic item versions, server client-question form, snapshots and bounded extraction repair. | Strong reference for reliable hosted clarification and persistent shared state; our main workspace does not yet provide that complete hosted loop. |
| [BroWeCooked](https://github.com/hridaydedhia/BriefReady_BroWeCooked) | Two role-oriented frontends, Supabase persistence adapters and rich workspace structures. Its brief-analysis service explicitly identifies itself as mocked/rule-based. | Broader collaboration surface; ScopeLens is more focused on evidence review and scope agreement. Breadth alone does not establish better extraction. |
| [rohitbuildsdev](https://github.com/rohitbuildsdev/BriefReady) | Real deterministic Python engine, FastAPI proposal route, exact source evidence and editable browser brief workflow. | Credible focused baseline. ScopeLens adds graph navigation, reviewed answer handoff and baseline/change history around the same core problem. |
| [CodeAstra / Shubham](https://github.com/shubham392007-sketch/CodeAstra-BriefReady) | Extensive source-processing jobs, evidence/chunk persistence, authenticated brief routes, versioned documents and export code. | Broader document infrastructure than ScopeLens. Its acceptance report still distinguishes local verification from unverified external/cloud operations. Competing with its entire feature inventory would dilute our entry. |
| [Vaishnavi / Binary Belles](https://github.com/vaishnavi-codes07/BriefReady_Round3) | Small frontend repository with client-questionnaire submission UI, API wrapper and seeded project data. The called `/api/briefready/*` backend implementation is not present in the inspected tree. | Useful simple journey/reference design. Backend completeness cannot be established from this repository; our review does not assume the live service is absent. |
| [Tejareddy / Brief_Ready](https://github.com/Tejareddy-123-la/Brief_Ready) | Only README and LICENSE in the current tree. | Reference-only repository; no runnable implementation to compare. ScopeLens has substantially more implemented functionality. |
| [hxrshx247 / FORGE ONE](https://github.com/hxrshx247-creator/BriefReady) | Speaker-aware rules, message-level evidence, client assent handling, conflict rules and grouped questions capped at five. | A particularly relevant reference: conversation attribution and concise questions can be more useful than additional model providers. Our main source model lacks equivalent message structure. |
| [Kunal Roy](https://github.com/kunalroy23042009/BriefReady) | FastAPI rules/risk/scope comparison, Supabase-token validation and frontend persistence for analyses, briefs, answers and versions. | More implemented account/cloud workspace structure. ScopeLens has a more explicit graph and reviewed change journey, while its cloud collaboration remains incomplete. |
| [Ritika / Nexora](https://github.com/ritikamathew21-ai/BriefReady) | Compact model-pointer extraction, deterministic source checks, conservative decisions, negative-sentence context and focused tests. | Strong extraction discipline with fewer moving parts. Its small codebase is not evidence of a weaker core; source truthfulness is already competitive. |
| [Sarthi / TheVision](https://github.com/sarthidarji128/BriefReady) | Local rules plus grounded model merge; cautious status precedence, original-offset quote mapping, editable review and usable fallback. | Competitive focused review MVP. ScopeLens's baselines, later changes and replay extend the lifecycle, but generic quoted extraction is not a unique differentiator. |
| [Sanny / Scope Twin](https://github.com/Sanny1921/briefready-scope-twin) | Deterministic dependency traversal, isolated change simulation and shared-work accounting. Current source also implements scenario storage, promotion and comparison beyond the narrower README description. | Stronger scenario/impact depth than our current graph. Illustrative effort arithmetic is not measured delivery prediction; our differentiation should be traceable agreement and human-reviewed impact. |
| [NetRunnerXD / ASTRANOVA](https://github.com/NetRunnerXD/BriefReady) | Detailed clarification state machine, approval-gated runner, budget controls, actual share-review routes and dry-run end-to-end tests. | One of the strongest breadth/depth competitors. Our current hosted collaboration and automation are less complete. A narrower, clearer and more reliable journey is the sensible response. |
| [Atharv](https://github.com/atharvrahate296/BriefReady) | Multi-stage verification, conflict/gap/question pipeline, named-version client review, stale-approval checks and structured diffs. | Strong reference for version-bound client review. Our manual approval text and coarse partial-removal behavior need substantial improvement. |
| [Shlok / Vortex](https://github.com/Shlok912/BriefReady) | Key-free local engine, per-item human review, background-vs-deliverable separation, source/model guards and explicit optional AI consent. | Strong focused reliability design. ScopeLens has a wider agreement/change lifecycle, but per-item review and background-context handling deserve equal rigor. |

## Primary source anchors

These are representative inspected implementation files; the manifest lists the wider sample. Source is linked rather than copied.

- Cybertron: [scopeWorkflow.ts](https://github.com/Aman-2311/briefready-cybertron/blob/main/src/lib/scopeWorkflow.ts), [scopeVersioning.ts](https://github.com/Aman-2311/briefready-cybertron/blob/main/src/lib/scopeVersioning.ts).
- John: [audit-lifecycle.ts](https://github.com/John-Varghese-EH/BriefReady/blob/main/src/domain/audit-lifecycle.ts), [PM adapter route](https://github.com/John-Varghese-EH/BriefReady/blob/main/src/app/api/pm-push/route.ts).
- Shreya: [private routes](https://github.com/ShreyaSingh0210/BriefReady/blob/main/backend/app/routes/private.py), [private workflow tests](https://github.com/ShreyaSingh0210/BriefReady/blob/main/backend/tests/test_private.py).
- AKATSUKI: [LLM stages](https://github.com/Tejareddy-123-la/Brief-Ready-AKATSUKI/blob/main/src/server/pipeline/llm-stages.ts), [reconciliation](https://github.com/Tejareddy-123-la/Brief-Ready-AKATSUKI/blob/main/src/server/pipeline/reconcile.ts), [author-reported evaluation](https://github.com/Tejareddy-123-la/Brief-Ready-AKATSUKI/blob/main/docs/dev/test-notes/eval-benchmarks.md).
- ggoswami: [client form routes](https://github.com/ggoswami777/BriefReady/blob/main/apps/api/src/routes/clarify.ts), [workspace repository](https://github.com/ggoswami777/BriefReady/blob/main/apps/api/src/db/workspaceRepo.ts).
- BroWeCooked: [brief analysis](https://github.com/hridaydedhia/BriefReady_BroWeCooked/blob/main/frontend/client/src/services/briefAnalysisService.ts), [persistence adapters](https://github.com/hridaydedhia/BriefReady_BroWeCooked/blob/main/frontend/client/src/services/mvpPersistenceService.ts).
- Rohit: [engine](https://github.com/rohitbuildsdev/BriefReady/blob/main/engine/core.py), [API](https://github.com/rohitbuildsdev/BriefReady/blob/main/api/app.py).
- CodeAstra: [processing pipeline](https://github.com/shubham392007-sketch/CodeAstra-BriefReady/blob/main/server/intelligence/pipeline.ts), [brief routes](https://github.com/shubham392007-sketch/CodeAstra-BriefReady/blob/main/server/routes/briefs.ts), [author-reported acceptance](https://github.com/shubham392007-sketch/CodeAstra-BriefReady/blob/main/BRIEFREADY_ROUND_3_FINAL_ACCEPTANCE_REPORT.md). An older readiness report was also inspected; old reported blockers were not assumed to remain unfixed.
- Vaishnavi: [client form](https://github.com/vaishnavi-codes07/BriefReady_Round3/blob/main/client.js), [API wrapper](https://github.com/vaishnavi-codes07/BriefReady_Round3/blob/main/ui.js).
- FORGE ONE: [confirmation checks](https://github.com/hxrshx247-creator/BriefReady/blob/main/backend/app/checks.py), [question grouping](https://github.com/hxrshx247-creator/BriefReady/blob/main/backend/app/questions.py).
- Kunal: [API/auth check](https://github.com/kunalroy23042009/BriefReady/blob/main/backend/app/main.py), [frontend persistence](https://github.com/kunalroy23042009/BriefReady/blob/main/frontend/src/main.tsx).
- Ritika: [review logic](https://github.com/ritikamathew21-ai/BriefReady/blob/main/lib/review.ts), [review tests](https://github.com/ritikamathew21-ai/BriefReady/blob/main/lib/review.test.ts).
- Sarthi: [verifier](https://github.com/sarthidarji128/BriefReady/blob/main/src/lib/engine/verify.ts), [conservative merge](https://github.com/sarthidarji128/BriefReady/blob/main/src/lib/engine/merge.ts).
- Scope Twin: [engine](https://github.com/Sanny1921/briefready-scope-twin/blob/main/api/engine.py), [store](https://github.com/Sanny1921/briefready-scope-twin/blob/main/api/store.py), [service operations](https://github.com/Sanny1921/briefready-scope-twin/blob/main/api/service.py).
- NetRunner: [state machine](https://github.com/NetRunnerXD/BriefReady/blob/main/src/lib/agent/state-machine.ts), [runner](https://github.com/NetRunnerXD/BriefReady/blob/main/src/lib/agent/runner.ts), [dry-run end-to-end tests](https://github.com/NetRunnerXD/BriefReady/blob/main/src/lib/agent/__tests__/northwind-e2e.test.ts).
- Atharv: [pipeline](https://github.com/atharvrahate296/BriefReady/blob/main/server/pipeline.js), [version-bound review](https://github.com/atharvrahate296/BriefReady/blob/main/server/clientReview.js), [diff](https://github.com/atharvrahate296/BriefReady/blob/main/shared/briefDiff.js).
- Shlok: [engine](https://github.com/Shlok912/BriefReady/blob/main/public/engine.mjs), [precision tests](https://github.com/Shlok912/BriefReady/blob/main/tests/precision.test.mjs).

## ScopeLens today: strengths and concrete gaps

Strengths visible in the implementation include deterministic local analysis, exact source spans, a connected graph/ledger/brief model, builder-reviewed replies, exclusion handling, local version snapshots, proposals, replay and portable exports. The magnifying-glass entry and restrained visual language provide a recognizable identity. This is a design judgment, not a measured visual win over every reference.

Important limitations:

1. **The product is split.** `/workspace` uses browser project state while `/processing` adds private local-backend jobs/baselines. A judge should not need to choose between those implementations to get the safest extraction and a complete agreement journey.
2. **The primary local path still has a demonstrated conditional-language miss.** A read-only local API check with `If approved, add login. No maintenance.` returned the login clause as Confirmed and no maintenance evidence item. The new processing validator handles these regression cases, but its safeguards have not been unified into the main workspace. This is a present reliability gap, not a hypothetical issue.
3. **Client handoff is cumbersome.** Current question links return an answer JSON file; they do not submit directly to a persistent builder project across devices.
4. **Conversation provenance is too coarse.** A single source string has no first-class message/sender/time model. A real quotation is not sufficient proof that the client, rather than the freelancer, proposed or accepted it.
5. **Partial removals are unresolved.** The current scope scanner uses sentence-level/keyword relationships; a removal can flag the containing requirement Unclear instead of retaining an exact reviewed remainder.
6. **Evaluation evidence is narrow.** The 20-case new regression set has 22 labeled targets authored with the implementation. Its 22/22 result is not independent accuracy, a cross-repository win or precision across all possible claims. General semantic question redundancy is not measured by duplicate decision IDs.
7. **Production collaboration remains unfinished.** New SQLite jobs are a local preview with cookie ownership, not authenticated hosted team accounts. No live Gemini success was established during this review, and the existing cloud site was not changed.

ScopeLens's current automated suite was rerun: **48 passed, one intentionally skipped paid-evaluation test**. Competitor tests were inspected but not executed, so their test quantities are not directly compared with ours.

## Recommendation against the supplied rubrics

### Current selection round

| Category | Weight | Highest-value ScopeLens work |
| --- | ---: | --- |
| Core journey end to end | 30 | One workspace: input → evidence review → clarification → saved baseline → reviewed change, without a broken middle or service setup |
| Technical depth/reliability | 25 | Shared validator, message provenance, stable requirement identity, stale-update protection and tests using fresh inputs |
| Progress against Round 1 | 20 | Map recorded promises to real screens, code and actual checks; explain deterministic graph/interpretation choices honestly |
| Three named improvements | 15 | Keep the exact recorded three; do not substitute the recent job preview for them |
| Usability | 10 | A self-guided path, clear next action, concise questions and readable state transitions |

### Final Round 3, if selected

| Category | Weight | Completion evidence to prepare |
| --- | ---: | --- |
| Product completeness | 25 | Finish the same primary journey, close empty/error/recovery states, publish remaining limitations |
| Exact three improvements | 20 | Hosted clarification; conversation reconciliation; precise version comparison, each demonstrably implemented |
| Reliability | 20 | Repeat/reload/bad input/expired link/stale version tests; persistent data and provider-failure behavior |
| Usability and real-world fit | 20 | Fresh users complete both builder and client journeys; revise confusing steps based on observations |
| Documentation and roadmap | 15 | Fresh-machine setup, environment reference, architecture, source credits, reproducible checks and a bounded next phase |

No score prediction is justified without judge testing. These are priorities aligned to the provided categories.

## Proposed scope: make the three commitments the flagship

The authoritative existing record is [ROUND3_COMMITMENTS.md](ROUND3_COMMITMENTS.md). The following elaborates delivery and presentation without silently replacing those commitments. No deadline was supplied, so this is a sequence, not a promised timetable.

### Foundation: one trustworthy workspace

Reuse the strongest new validation in the main local/server paths. Keep key-free local operation; an already existing Gemini enhancement can remain optional. Bring persisted review/baseline state into a coherent application model instead of adding another console. Separate extracted facts, exclusions, uncertainties, client answers and builder assumptions in both UI and export.

Exit checks: conditional and excluded clauses stay correct in the primary screen, imported source matches the evidence offsets, an edit invalidates stale reviews, and reloading restores the intended state. A local demo must not require a configured provider, n8n account or Adaption account.

### Improvement 1: client clarification that actually returns

A builder selects the most important questions and creates a revocable, expiring question-only link. A client on another browser/device can answer partially or choose “not sure.” The builder receives pending, source-linked answers. Review is required before changing the brief; a reply cannot silently rewrite an agreed baseline.

Present this as a small client inbox beside the scope, not a mail-agent management system. Direct form submission does not require automated email or n8n.

Exit checks: persisted cross-browser submission, another project's data inaccessible, expiry/revocation, duplicate submission handling, undecided answers preserved, and explicit apply/reject actions. A hosted demonstration needs one real persistent backend with owner access controls; that dependency must be configured and tested rather than faked.

### Improvement 2: a message-to-decision trail

Represent each original message with its own ID, sender label, order/time when supplied and preserved text. Evidence references message ID plus offsets. Show contradictory inclusions, exclusions, budgets and dates side by side. Let the builder retain the earlier decision, apply the reviewed later wording, or ask again. Imported sender labels remain unverified labels; identity must not be invented.

Limit the default question list to three to five distinct high-impact decisions, with the rest available on demand. Explain why each question matters. A declaration in a later message must not automatically outrank an earlier agreement.

Exit checks: source spans remain exact after multiple imports, freelancer suggestions do not become client approval, repeated messages do not duplicate requirements, disagreement stays open until reviewed, and independent labels expose both misses and false promotions.

### Improvement 3: an exact before/after change preview

Give requirements stable identities and decomposable subitems where appropriate. Compare any two reviewed versions, retaining unchanged scope and displaying additions, removals and edits. A request to remove Contact from Home/Menu/Contact must remove only Contact after approval. Not mentioning Contact is not a removal.

Use the existing graph to highlight affected requirements, linked open decisions and acceptance checks. Distinguish source-backed effects from rule-based planning suggestions. Builder-entered fee and timing changes remain explicitly entered terms. The preview stays separate until the selected changes and approval record are reviewed.

Exit checks: exact partial removal, exclusion reversal, proposal against an old version rejected, earlier baselines immutable, cancellation/discard leaves baseline unchanged, and the export matches the reviewed new version.

### Presentation and evidence across all three

Keep the current visual identity and make the workspace easier to read: conversation/source on one side, selected decision and evidence in the center, next action and consequences alongside. The graph should explain a selected decision rather than overwhelm the first screen. A guided progress strip can say Capture → Resolve → Review → Baseline. Client view should expose only the questions and necessary scope, without graph jargon.

Produce one polished scope pack: summary, included scope, exclusions, unresolved decisions, acceptance criteria, reviewed change summary and evidence appendix. Label client facts and builder notes distinctly. A beautiful export and a clear interaction are useful usability work; decorative animation is lower priority under these rubrics.

## A stronger demonstration

Use a fictional three-page café website with an explicit payment exclusion, client-supplied copy, a tentative booking request and a budget. Then:

1. Import the brief and show exclusions/tentative scope correctly without a model key.
2. Send three essential questions to a second browser; receive a partial reply with one unresolved answer.
3. Show a later message contradicting an earlier deadline. Trace both messages and make an explicit review decision.
4. Save baseline v1. Preview “remove Contact and add online payments”; show the exact page removal, exclusion reversal and affected acceptance checks.
5. Discard once to demonstrate no mutation. Reopen, review the selected terms and approval record, then save v2 and export the side-by-side scope pack.

This demonstration exercises the actual committed work. A narrated sequence is not enough: a fresh judge should be able to discover and complete it from the interface.

## Measurement and boundaries

Create an independently reviewed holdout of at least 50 fictional or explicitly authorized briefs/conversation sequences, separate from the existing development regressions. Measure source fidelity, exclusion precision/recall, conditional false-confirmation, conflict precision/recall, retained scope after partial removals, question usefulness/redundancy and successful client handoffs. Report denominators, failures and model/rule mode separately. Never compare a competitor's authored benchmark percentage with our different dataset as if they were a leaderboard.

Run 5–8 fresh user sessions spanning both roles. Record where they get stuck and whether they finish without prompting; do not invent completion times or testimonials. Use these observations to simplify the workflow, especially the answer handoff and graph vocabulary.

Use the Next.js backend for validations and state transitions and one persistent database when hosted collaboration is ready. n8n can be revisited later for genuine scheduling/integration needs; Adaption can be revisited only if measured extraction failures justify another provider or training experiment. A custom-trained model, GNN, marketplace, mobile app or autonomous mail agent is not required to deliver the three commitments.

The recommended next implementation action is **unifying validation and project state in `/workspace`**, immediately followed by **hosted pending client replies**. Neither has been claimed as newly implemented in this review. No service was activated, no credentials were requested, no provider credits were consumed and no deployment was performed.
