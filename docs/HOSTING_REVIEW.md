# Alternative persistent-container hosting plan

> Superseded as the default hosting path by the user-authorized Vercel release. See `DEPLOYMENT.md` and `VERCEL_STORAGE.md`. The Render estimate below remains an unprovisioned alternative; no Render subscription was activated.

The latest project/client workflow requires the same persistent application backend for both roles. The old public site is an earlier build. Pushing source does not deploy it: automatic Vercel Git deployment remains disabled. A static-only host cannot provide these shared-state APIs.

## Reviewable setup

The Dockerfile binds the app to `0.0.0.0:3000`, runs as an unprivileged user and stores data in `/data/scopelens`. `compose.yaml` provides a persistent named volume, localhost-only port and database health check. No keys are needed. With Docker installed, `docker compose up --build -d` starts a local container, and `docker compose down` stops it while retaining data. `docker compose down -v` deletes the named volume and must not be used on valuable records. Docker is not installed on the implementation machine, so the container build and volume permissions remain an explicit check; native Node build/run is verified.

For a public host, use one always-on instance, a private writable persistent disk at `/data/scopelens`, HTTPS, same-origin routing, a health check at `/api/health` and a reviewed backup/retention process. Preserve the SQLite database and accompanying `.key` together. Do not enable multiple instances against independent disks. Provider keys stay absent for the judge's local-analysis workflow. The current owner session is browser-bound; no account recovery or authenticated client-signature claim is made.

## Cost estimate before provisioning

Illustrative Render configuration, checked against [Render pricing](https://render.com/pricing) on 28 December 2026: a $7/month 512 MB web instance plus 1 GB disk at $0.25/GB/month gives **$7.25/month base**. This is an estimate, not an account quote. Taxes, workspace charges, excess builds/traffic, domains and optional model usage can add cost. The smallest instance has not been capacity-tested; select a larger instance if measurement warrants it. Do not use an idle-sleeping free service as evidence of an always-on judge workflow. No service, disk or subscription has been created.

## Deployment approval and acceptance

Approval must identify the host, monthly budget and permission to publish this build. Then create the persistent service, confirm ownership/backup permissions, and run these checks against the new HTTPS origin:

1. A new browser opens `/workspace`, sees a single next step, creates a project and saves it.
2. Import a fictional email/WhatsApp thread, confirm roles and exact body ranges; builder suggestions remain outside client scope.
3. Inspect an unlinked passage; flag it for clarification, and verify a baseline is blocked until source and evidence reviews are complete.
4. A second browser/device opens only the question link, submits a partial response and “Not sure”; the builder reviews it explicitly.
5. Record v1; discard a change preview once; record selected, approved changes as v2; verify exact changes, export and reload.
6. Restart the service and verify the saved project, review state, raw import, both versions and link revocation survive.
7. Confirm a second owner cannot access the first project and stale updates are rejected. Record actual Firefox/WebKit/mobile outcomes.

Do not publish a success claim until these checks pass on the hosted instance. `/api/health` proves database availability, not durable storage across restarts; step 6 is essential.
