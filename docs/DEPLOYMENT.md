# Production release — 28 December 2026

- URL: https://scopelens-app.vercel.app/workspace
- Vercel project: `scopelens-app`, existing Hobby team.
- Deployment: `dpl_Bznibb7cE2QQh5xyYxMAF3u38wq7`.
- Runtime source commit: `021777f2ce631e1d933ba82eb9c17ccbbd67e8ed` (subsequent release-documentation commits do not change runtime code).
- Framework: Next.js 16.5.3, Node.js 22.x.
- Status: READY; staged production built successfully in about 21 seconds, tested, then promoted without rebuilding.
- Observed: 28 December 2026, 14:38 UTC.

## Verification

`npm run check`: 150 tests passed, one paid live-evaluation test intentionally skipped; typecheck and production build passed. Atomic snapshot mock tests and SDK transport tests cover persistence, owner isolation, immutable baselines, link recovery, conditional writes, concurrent publication, failure handling and strong ETags.

A protected staged-production test passed the full fictional HTTP journey using the Vercel CLI's authenticated request transport. The same full smoke passed again on the public production origin without a Vercel login: local extraction → private save → link recovery/idempotency → second-owner isolation → question-only client form → undecided partial response held pending → reviewed baseline → exact Contact removal/payment reversal → immutable history → revocation → uncovered passage → rejected premature baseline → unconfirmed clarification → recorded source review. The successful smoke deleted its own test project.

Public `/api/health` returned HTTP 200, schemaVersion 4, database available and storage `private-vercel-blob-snapshot`. Browser verification confirmed the public guided workspace without login and a fictional project save/reload. Runtime log inspection for the released deployment showed expected Node experimental SQLite warnings; no other application exception was observed in the inspected window. This is a release check, not a long-term reliability or security certification.

An initial staged attempt rejected writes because compression changed the object ETag into a weak response validator. It was not promoted. The fixed adapter requests uncompressed origin bytes, requires a strong ETag and writes an opaque snapshot content type. The corrected build passed both staged and public smoke tests before this record was finalized.

## Storage and cost boundaries

The private store is dedicated to ScopeLens; credentials remain server-side. Temporary function files are scratch only. Every hosted request reloads the durable private snapshot. Mutations publish with an ETag precondition; acknowledged state is never silently overwritten. The 8 MB decoded database cap and snapshot-wide conflict behavior make this suitable for a small hackathon deployment, not high write concurrency. See `VERCEL_STORAGE.md`.

Estimated added cost: $0 within the existing Hobby allowances. No Pro upgrade, paid model call, training, n8n activation or Render subscription was performed. Hobby quota exhaustion can pause storage; monitor real usage. Existing local data is not uploaded automatically. Human holdout adjudication, independent unfamiliar-user research and wider capacity testing remain pending.

## Release control

Automatic Git deployment remains disabled. Production was staged with `--prod --skip-domain`, checked, then promoted through the authenticated Vercel integration. The prior production deployment `dpl_6PsNt4UnWYu8sjCAcbQtbcYTpdN3` remains available for rollback, but has the older browser-only workflow. Future releases should retain this tested staging/promotion sequence. Standard Vercel runtime logs are available; no additional external log drain or monitoring service was provisioned in this release.
