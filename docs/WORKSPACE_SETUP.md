# Workspace setup, hosting and recovery

## Local development

Use Node 22.23.2+, `npm ci --legacy-peer-deps`, `npm run dev`. Open `/workspace`. No `.env.local` is needed for local analysis or backend project saves. Source parsing is browser-local; explicit saves and reviewed actions send project data to this application backend.

`SCOPELENS_DATA_DIR` optionally selects the private persistent directory (default `.scopelens`). The new database is `workspace.sqlite`, with an accompanying `workspace.sqlite.key` used for deterministic private-link command recovery. Keep both together, outside any publicly served directory. Default directory/file modes are 0700/0600 on the development machine. SQLite and backups are not encrypted. Back up the directory while the application is stopped, or use a proper SQLite online backup; copying a live database is not a guaranteed consistent backup.

The owner cookie lasts 30 days and is HttpOnly, SameSite=Strict, Secure over HTTPS. Ownership is browser-bound. This release does not implement account recovery or authenticated team identities. Export a full JSON backup from the workspace before clearing cookies. A JSON import is a supplied historical record whose quote grounding is checked; imported history is not an authenticated approval trail.

## Share a client link

Save/inspect a project, select questions and use **Create hosted client link** under Client questions. The application creates the link and persists its frozen question set. The client needs no builder cookie. Only title, intended questions and expiry are returned by the public token API. Anyone holding the bearer link may answer; no client identity claim is made.

Open the link in another browser/profile for local verification. `localhost` is not reachable from another device. A LAN address or externally hosted HTTPS origin requires the app server to be reachable; no tunnel or external host was created for this update. Client responses wait in the builder inbox for Apply or Reject. “Not sure yet” cannot be applied as a concrete fact. Revoke links when finished; changing source messages or question wording revokes previous links automatically.

## Hosting requirements, pending approval

`vercel.json` sets `git.deploymentEnabled` to false so authorized GitHub source pushes do not trigger Vercel Git deployments. This follows [Vercel Git configuration](https://vercel.com/docs/project-configuration/git-configuration). Hosting still requires separate approval; re-enable automatic deployments only as part of that reviewed setup.

The main state service requires a persistent filesystem and a single application instance attached to it. `/api/projects`, `/api/client` and database health report unavailable on recognized ephemeral Vercel/AWS Lambda runtimes. Do not deploy this build as a claim of cloud persistence to the old Vercel site. A later multi-instance deployment should use a shared transactional store and distributed abuse limits rather than multiple independent SQLite files.

A reviewable Dockerfile is included. It builds with Node 22.23.2 and installs `zip`, runs as the unprivileged Node user, listens on port 3000 and uses `/data/scopelens`. Mount a private persistent volume there, make it writable by the container's Node user, terminate HTTPS at the hosting proxy, and preserve same-origin routing for app and API. The Docker image was not built or deployed in this session; native npm build/run was tested. `.dockerignore` excludes credentials, local data, output, source checkouts and hosting metadata.

No hosting subscription, paid service, tunnel, workflow activation or deployment has been performed. Review provider pricing and obtain approval before provisioning. The manual GitHub Actions workflow may consume hosted runner minutes according to the account plan; it is prepared but has not been launched.

## Operational checks

- `GET /api/health`: database availability and local-analysis support; no keys or project text.
- Run `npm test`, `npm run eval:workspace`, `npm run build`, `npm run typecheck`.
- Start the local server and run `npm run smoke`. It is restricted to localhost and uses only fictional inputs, without providers.
- Open builder and client in separate browser sessions. Submit partial/undecided replies, review or reject them, reload the builder, record v1, preview a partial removal/exclusion reversal, discard once, and apply selected reviewed changes as v2.
- Test a second owner cannot read or mutate the first owner's project, a revoked link fails, a stale tab cannot save, and a stale proposal cannot be applied.

Client links and commands are bounded, but this single-user prototype is not a finished public multi-tenant account service. Before open public hosting, assess authentication, shared service quotas, retention, backups and incident response for the actual deployment. Local data has no automatic retention purge; owners can delete projects, which removes dependent links/responses/reviews/proposals. Source archives exclude all runtime data.
