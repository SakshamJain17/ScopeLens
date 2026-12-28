# Workspace setup, hosting and recovery

## Local development

Use Node 22.23.2+, `npm ci --legacy-peer-deps`, `npm run dev`. Open `/workspace`. No `.env.local` is needed for local analysis or backend project saves. Source parsing is browser-local; explicit saves and reviewed actions send project data to this application backend.

`SCOPELENS_DATA_DIR` optionally selects the private persistent directory (default `.scopelens`). The new database is `workspace.sqlite`, with an accompanying `workspace.sqlite.key` used for deterministic private-link command recovery. Keep both together, outside any publicly served directory. Default directory/file modes are 0700/0600 on the development machine. SQLite and backups are not encrypted. Back up the directory while the application is stopped, or use a proper SQLite online backup; copying a live database is not a guaranteed consistent backup.

The owner cookie lasts 30 days and is HttpOnly, SameSite=Strict, Secure over HTTPS. Ownership is browser-bound. This release does not implement account recovery or authenticated team identities. Export a full JSON backup from the workspace before clearing cookies. A JSON import is a supplied historical record whose quote grounding is checked; imported history is not an authenticated approval trail.

## Share a client link

Save/inspect a project, select questions and use **Create hosted client link** under Client questions. The application creates the link and persists its frozen question set. The client needs no builder cookie. Only title, intended questions and expiry are returned by the public token API. Anyone holding the bearer link may answer; no client identity claim is made.

Open the link in another browser/profile for local verification. `localhost` is not reachable from another device. A LAN address or externally hosted HTTPS origin requires the app server to be reachable; no tunnel or external host was created for this update. Client responses wait in the builder inbox for Apply or Reject. “Not sure yet” cannot be applied as a concrete fact. Revoke links when finished; changing source messages or question wording revokes previous links automatically.

## Hosting requirements

`vercel.json` sets `git.deploymentEnabled` to false so authorized GitHub source pushes do not trigger Vercel Git deployments. This follows [Vercel Git configuration](https://vercel.com/docs/project-configuration/git-configuration). The user explicitly authorized the Vercel release. Automatic Git deployment remains disabled; releases are staged, tested and manually promoted.

Native local hosting uses a private persistent SQLite filesystem. Vercel uses `workspace-runtime.ts` instead: each request opens an isolated temporary SQLite copy of a private Blob snapshot, executes the same commands, then publishes mutations with an atomic ETag precondition. Temporary files are never treated as saved state. Missing storage configuration fails closed; no local fallback is substituted for a successful hosted save. See `VERCEL_STORAGE.md` for bounds and concurrency behavior.

A reviewable Dockerfile is included. It builds with Node 22.23.2 and installs `zip`, runs as the unprivileged Node user, listens on port 3000 and uses `/data/scopelens`. Mount a private persistent volume there, make it writable by the container's Node user, terminate HTTPS at the hosting proxy, and preserve same-origin routing for app and API. The Docker image was not built or deployed in this session; native npm build/run was tested. `.dockerignore` excludes credentials, local data, output, source checkouts and hosting metadata.

The authorized Vercel release uses the existing Hobby account and a private Blob store within its included allowance. No paid-plan upgrade, tunnel, training or paid inference is enabled. The manual GitHub Actions workflow may consume hosted runner minutes according to the account plan; it is prepared but has not been launched.

## Operational checks

- `GET /api/health`: database availability and local-analysis support; no keys or project text.
- Run `npm test`, `npm run eval:workspace`, `npm run build`, `npm run typecheck`.
- Start the local server and run `npm run smoke`. It is restricted to localhost and uses only fictional inputs, without providers.
- Open builder and client in separate browser sessions. Submit partial/undecided replies, review or reject them, reload the builder, record v1, preview a partial removal/exclusion reversal, discard once, and apply selected reviewed changes as v2.
- Test a second owner cannot read or mutate the first owner's project, a revoked link fails, a stale tab cannot save, and a stale proposal cannot be applied.

Client links and commands are bounded, but this single-user prototype is not a finished public multi-tenant account service. Before open public hosting, assess authentication, shared service quotas, retention, backups and incident response for the actual deployment. Local data has no automatic retention purge; owners can delete projects, which removes dependent links/responses/reviews/proposals. Source archives exclude all runtime data.
