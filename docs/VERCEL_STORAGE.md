# Vercel release storage

The user authorized publication to the existing `scopelens-app` project. This project uses Vercel Hobby. A dedicated **private** Blob store is connected through a server-only environment variable; no token is included in the repository, browser bundle, exports or source archive. Optional Gemini, Adaption and n8n paid operations remain disabled.

## Cost estimate and limits

Expected additional cost: **$0 within the existing Hobby allowance**. Vercel documents 1 GB storage, 10,000 simple operations, 2,000 advanced operations and 10 GB Blob transfer included. Hobby exhaustion pauses Blob access instead of charging overages; other included Function/CDN limits also apply. No Pro upgrade or trial is authorized. [Official limits and pricing](https://vercel.com/docs/vercel-blob/usage-and-pricing).

These allowances are shared and finite. The snapshot adapter favors correctness and compatibility for a small hackathon deployment, not scalable database throughput. Every read downloads the current snapshot; writes upload a new complete snapshot. Owner inbox polling also consumes reads. Monitor the existing account's usage. Move to a transactional shared database before wider/high-traffic use; no automatic paid migration is performed.

## State transition

1. Server retrieves `scopelens/v1/production.json` from the **private** store with `useCache: false` and `Accept-Encoding: identity`. Compressed responses can expose weak representation ETags; the adapter requires a strong object ETag and refuses weak validators. Preview branch snapshots use a different namespace.
2. The bounded envelope contains the SQLite bytes and private link-recovery key. Original owner isolation, review gates, normalized records and immutable snapshots are reused unchanged. Secrets never pass through a public download endpoint.
3. A unique 0700 temporary directory receives the bounded database/key with 0600 files. SQLite transactions run synchronously against this isolated copy. Scratch files are closed and removed after every request.
4. A successful mutation publishes only after Blob accepts a conditional write against the ETag read in step 1. First creation uses overwrite-disabled semantics. Concurrent publication produces 409; the caller reloads before retrying. A failed upload never returns save success.
5. Read-only requests do not publish. Idempotent command replays retain the same persisted recovery key, so question-link recovery works across fresh function executions.

[Private cache bypass](https://vercel.com/docs/vercel-blob/private-storage) and [conditional Blob writes](https://vercel.com/docs/vercel-blob) use the official SDK. The adapter caps decoded databases at 8 MB and fetched envelopes at 12 MB; full storage fails closed. Raw database contents are never used as an API response. Local projects are not silently uploaded: saving/importing into the hosted application is an explicit action.

A single shared snapshot means unrelated concurrent writers can conflict. This preserves acknowledged data but is less concurrent than a database. Corruption, missing credentials or network failures produce an error without replacing existing data. Browser-bound owner capabilities, bearer question links and lack of account recovery retain the limitations in `WORKSPACE_SETUP.md`.

## Verification and operations

`snapshot-workspace.test.ts` uses an atomic in-memory transport with fresh adapter instances. It tests persistence, isolation, links, idempotency, pending replies, immutable baselines, concurrent creation/updates, failed saves and corrupt storage. Store/domain/API tests continue to run locally. Hosted HTTP/browser tests must additionally verify the actual SDK/Blob behavior.

The production smoke uses only fictional data and deletes its own project. Run only for the authorized existing origin:

```sh
SCOPELENS_SMOKE_URL=https://scopelens-app.vercel.app SCOPELENS_SMOKE_APPROVED_REMOTE=true npm run smoke
```

This consumes free-tier operations and no model credits. General remote targets are rejected. Deploy reviewed code as staged production (`--prod --skip-domain`), inspect health, then promote the tested deployment. Keep the previous production deployment available for rollback. Automatic Git deployment remains disabled. Human holdout labels and independent usability sessions remain pending.
