# ScopeLens architecture

## Data flow

```text
Original request (browser)
  ├─ Local mode → literal spans + rules + checklist gaps
  └─ Gemini mode → partial contact masking → bounded server route
                   → structured Gemini candidates → Zod validation
                   → restore private tokens in browser
       ↓
Local quote verifier + Unicode source spans + ambiguity checks
       ↓
Confirmed / Unclear / Missing item records
       ├─ Evidence ledger + original-source highlights
       ├─ Graph nodes + typed edges
       ├─ Priority/impact-ranked client questions
       └─ Deterministic editable brief
       ↓
Human-reviewed client answers → explicit regeneration
       ↓
Reviewed local baseline → follow-up comparison → change proposal
       ↓
Explicit recorded approval → next local baseline + replay history
```

## Graph semantics

`source → requirement` support edges require a real quote with original character offsets. `requirement → decision` dependency edges use transparent rules and are explicitly planning guidance. `confirmed item → brief` edges show eligibility for template composition, not evidence of a signed contract. The graph is computed from the same records as the ledger; it is not an independent source of truth.

The graph renderer uses HTML buttons for nodes and SVG Bézier paths for edges. It supports keyboard selection, zoom, fit, a focused/key-items view and a full-items view with intentional internal scrolling. The ledger provides a parallel list presentation.

## State and persistence

`Draft` contains analysis, input, pending and approved answer maps, builder notes, edited questions, editable Markdown, checklist ticks, snapshots and events. Save explicitly serializes projects to versioned localStorage. JSON imports are size- and schema-validated. A duplicate imported project receives a new local ID. Baselines copy reviewed records so later working changes do not mutate earlier snapshots. Browser data remains user-editable and unencrypted.

Client question links encode only selected questions and project ID/title in a URL fragment. Clients download an answer JSON file. Importing populates pending answers, not approved facts. No shared database, user account, authentication or automatic email is implied.

## Server boundaries

`GET /api/analyze` returns provider configuration presence and model name, never the key. `POST /api/analyze` accepts masked text, uses the server environment for provider credentials, caps the request to 32 KiB and the text to 5,000 characters, applies instance-local rate limiting, and uses a 30-second provider timeout. Provider errors are sanitized. `/api/transcribe` verifies supported image signatures and applies image/body limits; images are explicitly sent unmasked.

Both provider routes are stateless at application level and use no-store responses. Cloud-provider processing policies remain external. Same-origin checks protect normal browser use; this is not a substitute for authenticated service quotas. In-memory rate limiting is per process and not distributed.

## Reliability model

Unsupported quotes are rejected. Quotes with vague/tentative wording remain unclear. Confirmed source text is displayed and exported literally to reduce unsupported paraphrasing. Missing data never receives invented values. Exact quotes may still be misinterpreted, and rules may miss contextual negation or dependencies; human review remains required.

The local scanner works without Gemini. Live errors remain visible and let the user explicitly select local mode. No fake latency, fabricated confidence percentages, invented fees or synthetic approval success is used.
