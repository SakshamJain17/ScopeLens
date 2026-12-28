# ScopeLens implementation status

## Focused scope entry

The homepage at `/` is a single-screen introduction with an interactive magnifying glass over a fictional client request, one Enter Dashboard action and a visible sound toggle. Pointer movement shifts the lens; reduced-motion preferences disable the motion. A quiet procedural shutter sound is unlocked by the click and played once when the workspace mounts. No external audio service or music is used. Dashboard actions are text-first, with decorative arrows removed. `/workspace` contains the product. Legacy root question links redirect to `/workspace#clarify=…`.

Locally bundled DM Sans is used throughout. ZTNature was not supplied. The black-and-white workspace retains red selection accents and sharp surfaces. See [product checklist](PRODUCT_CHECKLIST.md) for shipped, unverified and future work.

## Submitted proposal coverage

| Promise | Implementation |
| --- | --- |
| Immediate audit, editable brief and checklist | `analyze.ts`, `brief.ts`, Workspace; available without client replies or a key |
| Confirmed / Unclear / Missing | Quote verification, ambiguity rules and project-specific gap checklists |
| Exact quote and source position | Strict quote verifier, UTF-16 spans, source highlights and inspector |
| Evidence and Decision Graph | Interactive React/SVG view; exact evidence links and separately labeled heuristic dependencies |
| Strict / broader interpretation | Conservative illustrative rule-based readings; no independent-model consensus claimed |
| Prioritized editable questions | Decision importance and suggested dependency impact; friendly/formal message |
| Question-only client link | URL-fragment payload; client downloads JSON; builder imports pending answers |
| Partial replies and undecided answers | Partial answers accepted; uncertainty phrases remain open |
| Reply conflicts and reopening | Earlier/pending wording shown side by side; explicit review for differences; reopen reviewed decisions |
| Builder notes separate from evidence | Notes and edited Markdown are labeled separately |
| Reviewed baseline v1 | Dated local snapshot; open decisions stay open |
| Change proposal and baseline v2 | Follow-up comparison, exclusions, builder-entered fees/timing and explicit approval record |
| Replay | Local event timeline and earlier snapshots |
| Documents and screenshots | Local PDF/TXT/MD/EML extraction; Gemini screenshot transcription requires a key |
| Dictation | Feature-detected browser speech recognition; physical microphone remains unverified |
| Exports and saves | Markdown, clipboard text, browser-print PDF, validated JSON and explicit localStorage save |
| Public deployment | Live at https://scopelens-app.vercel.app |
| User evaluation | Planned sessions and labeled-request evaluation remain outstanding |

## Nine reference projects

The pinned local checkouts are under `.sources/`. Reuse and licensing are recorded in `THIRD_PARTY_NOTICES.md` and `docs/source-manifest.json`.

| Reference | Relevant capability carried into ScopeLens |
| --- | --- |
| Aman / Cybertron | Structured audit, checklist gaps, ambiguity and ranked questions |
| ggoswami / BriefReady | Quote normalization and source-offset mapping; clarification/snapshot workflow |
| BroWeCooked | Literal span extraction and workspace organization |
| John Varghese | Drift scanning and design-token parsing |
| AKATSUKI | Strict verifier and ambiguity lexicon; interpretations/dependency concepts |
| Shreya Singh | Clipboard handling, reviewed answers and separation of builder decisions |
| rohitbuildsdev | Deterministic local behavior, preserved source and cautious brief composition |
| Vaishnavi Round 3 | Intake, clarification, agreement and scope-creep review |
| CodeAstra | Document handoff and export navigation |

Marketplace, project execution, messaging infrastructure and cross-project memory are outside the submitted proposal's build scope. Accounts, cloud sync, authenticated signatures, a trained GNN and a custom-trained model are not implemented.

## Analysis service

`POST /api/analyze` supports `mode: "local"` for a server-side verified rules pipeline and `mode: "gemini"` (default) for structured Gemini extraction with server verification. The browser local mode continues to process entirely in the browser. Gemini results are verified again after restoring masked contacts to map evidence to the original source. Provider routes enforce origin, size, schema and rate boundaries.

Set `GEMINI_API_KEY` and optionally `GEMINI_MODEL` in `.env.local` and restart, or configure the Vercel production environment and redeploy. Keys are server-only. The Settings page and visible Source & credits links have been removed. No key is needed for the local central workflow. Successful real Gemini extraction and image transcription cannot be verified until a valid key and quota are available.
