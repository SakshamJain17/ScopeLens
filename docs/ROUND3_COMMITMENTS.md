# Round 3 commitments

These are the exact three major improvements selected for Round 3. Their local implementations are now present; external deployment and independent user verification remain pending. The team should use these exact commitments in the official submission. This file is a repository record, not an event-form submission.

## 1. Direct hosted client clarification

Replace the answer-file return step with a hosted question-only form whose replies reach the builder's project across devices. Preserve explicit human review before a reply changes the brief.

Acceptance criteria:
- The builder shares a link containing only the intended questions and project title. The client cannot read original messages, internal notes, other projects or credentials.
- A client can submit a partial reply from another device. The builder can reopen the project and see the persisted reply as pending, linked to the original question.
- A pending reply never modifies the brief or approved baseline automatically. Invalid, expired or revoked links produce a clear error, and access tests verify project isolation.

Implemented locally through transactional SQLite, owner capability isolation, expiring/revocable client links, pending partial responses and explicit apply/reject. Cross-browser local submission is verified. External multi-device hosting is not yet deployed.

## 2. Evidence-based conversation reconciliation

Review several dated client messages and replies together, with message-level provenance and explicit conflict decisions rather than treating each new answer as an isolated replacement.

Acceptance criteria:
- Import or paste multiple labeled messages and retain their original wording, sender label and sequence. Each extracted statement links to its exact source message and quote.
- For the supported evaluation cases, contradictory budgets, deadlines, inclusions and exclusions appear as unresolved conflicts with earlier and later evidence side by side. The builder can keep the earlier decision, apply the reviewed later one or ask again.
- Uncertain replies and builder notes do not become client facts. Publish the labeled evaluation fixtures and actual results, including misses and limitations; do not inherit reference-project benchmarks.

Implemented in the Conversation view with supplied sender labels, per-message quote offsets, duplicate handling and explicit supported conflict decisions. Automated fictional conversation cases pass; general multilingual semantics and independent human adjudication remain unverified.

## 3. Precise scope-version comparison

Upgrade the present sentence-level scope scanner to item-level scope review, especially when a follow-up removes only part of a deliverable or changes an existing constraint.

Acceptance criteria:
- Compare any two saved scope versions and show added, removed, changed and unchanged deliverables, budget and deadline evidence with stable item identity.
- In a request containing Home, Menu and Contact pages, a reviewed removal of Contact removes only Contact. Omission from a later message never removes a deliverable by itself. Exclusion reversals and conflicting terms remain visible for review.
- Export a change proposal and version comparison with builder-entered fee/timing terms. Only a supplied, reviewed approval advances selected changes; earlier versions remain intact and replayable.

Implemented with stable scope entries, supported named-page decomposition, exact partial removals, exclusion reversals, version-bound proposals and arbitrary two-version comparison. Unsupported or ambiguous changes require clarification; no universal semantic diff is claimed.

## Completion standard

Each improvement requires a working deployed workflow, corresponding source code, reproducible tests and a demo using fresh input. Documentation alone does not count as delivery. Changes to these commitments should be agreed by the team before the official submission, rather than silently changing the Round 3 target later.

## Current completion boundary

All three feature areas are implemented and tested locally in the unified workspace. The deployed-workflow completion requirement above remains pending an approved persistent host and external verification. The existing Vercel site has not been changed. Independent user sessions, human adjudication and live model validation must be supplied as real evidence before claiming them.
