# ScopeLens

[Open ScopeLens](https://scopelens-app.vercel.app) · [Workspace](https://scopelens-app.vercel.app/workspace) · [Product checklist](docs/PRODUCT_CHECKLIST.md)

**Evidence before agreement.** A project-scope intelligence workspace by **ByteCoders**.

ScopeLens turns a vague client request into source-linked requirements, open decisions, prioritized questions and an editable brief. A decision graph explains suggested planning relationships; dated baselines and reviewed change proposals keep later requests in context.

## Run locally

Use Node.js 22.23 or newer and npm. From this directory:

```sh
npm ci --legacy-peer-deps
npm run dev
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000) for the interactive scope introduction, or [/workspace](http://127.0.0.1:3000/workspace) for the product. The initial Lumina Studio project is a clearly labeled fictional example analyzed by the actual local engine. No API key or account is needed for local analysis.

For a production build:

```sh
npm run build
npm start
```

The build creates a source archive at `/source.zip`. The archive command uses `zip`, available on the development Mac; install that command on Linux build hosts if missing. No private environment file is included.

## Optional Gemini configuration

Create `.env.local` from `.env.example` and set `GEMINI_API_KEY`. `GEMINI_MODEL` defaults to `gemini-2.5-flash`; select a model enabled for your key if necessary. Restart the server after editing environment settings. Never use a `NEXT_PUBLIC_` prefix for credentials.

On Vercel, configure GEMINI_API_KEY in the project environment variables and redeploy. Provider keys are server-only; there is no Settings page or browser key-entry field. New requests default to Gemini when the server reports a configured key; otherwise the local scanner remains available. Configuration checks presence, not validity; a real analysis verifies provider access.

Choose **Gemini + verification** when analyzing a new request. Common contact details are masked in the browser before text requests. Provider failures are surfaced clearly; select the local scanner to continue without sending another external request. Local mode is deterministic and does not secretly call a provider.

## Complete workflow

1. **Capture:** use New project, paste text, select a fictional example, or import PDF/TXT/MD/EML. PDF/text extraction happens locally. Screenshot transcription explicitly sends the full image to Gemini. Browser voice dictation is feature-detected and may use the browser's speech provider.
2. **Inspect:** select nodes in Decision graph or filter Evidence ledger. Quote spans map back to the original message. Confirmed means explicitly stated, not signed or independently verified. Missing decisions have no fabricated quote.
3. **Interpret:** selected vague phrases expose conservative and broader illustrative readings. These are rule-generated examples, not independently measured model consensus.
4. **Clarify:** review question importance and suggested dependency impact, edit the question text, select questions and copy a friendly/formal message. Record an actual client answer, review it and apply it explicitly.
5. **Client handoff:** create a portable question link. The URL fragment contains only project ID/title and selected questions. The client downloads answers as JSON and returns that file to the builder. Import answers into the correct project and review each one before applying it. There is no simulated server submission.
6. **Brief:** edit the Markdown draft, regenerate it explicitly after answer changes, tick builder delivery tasks, and export Markdown, clipboard text, browser-print PDF or a portable JSON backup.
7. **Baseline:** record the reviewed scope and brief as a dated local snapshot. Open decisions remain open.
8. **Scope guard:** compare a new message with the latest snapshot, inspect possible additions/removals/constraint changes, choose what to propose, and enter fee and timing impacts yourself. Copy the proposal. Only an explicitly supplied, reviewed approval record can create a new snapshot. No client identity is authenticated.
9. **Replay:** inspect the local decision history and earlier scope snapshots. Save explicitly to retain the project in this browser. Export a backup before clearing browser data or switching devices.

Localhost question links work only on the host computer. Deploy the app to an HTTPS host before sharing externally. The current application is hosted at https://scopelens-app.vercel.app; no event-form submission has been performed.

## Technical structure

- Next.js App Router, React, TypeScript and locally bundled DM Sans/Manrope fonts.
- Google Gen AI SDK for optional structured Gemini extraction and image transcription.
- Zod validation at provider, project-backup and client-answer boundaries.
- Deterministic literal-span extraction, project-specific checklists, ambiguity lexicon, contextual financial/date checks, source quote verification and template brief composition.
- An SVG/HTML graph built from real requirement records. Edges explicitly distinguish exact quote support, brief inclusion and heuristic planning dependencies. No graph database or trained GNN is claimed.
- Browser localStorage for explicitly saved projects. Client forms use readable URL-fragment payloads, not an account/database service.
- Stateless provider routes with bounded request readers, same-origin browser checks, timeouts, no-store responses, in-memory rate limits and sanitized error messages.
- Prior source snapshots remain separate from working changes. They are not cryptographically signed or tamper-proof.

See [implementation status](docs/IMPLEMENTATION_STATUS.md), [architecture](docs/ARCHITECTURE.md), [verification](docs/VERIFICATION.md), [source manifest](docs/source-manifest.json) and [reuse disclosures](THIRD_PARTY_NOTICES.md).

## Checks

```sh
npm run typecheck
npm test
npm run build
```

The test suite checks evidence and privacy invariants, source offsets, exclusion handling, graph edge semantics and scope-change behavior. It is not a claim of live-model accuracy. See the verification document for actual results and untested integrations.

## Boundaries and disclosures

The local scanner is strongest on common English project phrasing, with selected multilingual ambiguity rules. It can miss implicit features or classify text imperfectly. Exact quote presence does not establish semantic correctness. Graph dependencies and scope comparisons are planning suggestions requiring review. No automatic prices, delivery estimates, legal contracts, authenticated approvals, real-time collaboration, cloud sync or marketplace are implemented.

Text masking is partial. Names, addresses and confidential project context may remain. Images are sent unmasked after explicit action. Google/provider retention and speech-provider processing are outside this app's control. Browser storage, backups and question links are unencrypted. Do not paste credentials or unauthorized confidential material.

This project includes adapted code and ideas from nine repositories supplied by the requester. Original authors are credited, the applicable license texts are preserved, and significant AI assistance is disclosed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). No original repository was forked or modified. Team participant names and individual contribution claims are deliberately not invented. The official hackathon build window must be checked by the team before submitting.
