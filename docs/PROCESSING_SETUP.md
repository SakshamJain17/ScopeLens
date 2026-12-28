# Brief processing preview: Adaption + n8n Cloud

## Optional integration reference

The current product workflow is unified in `/workspace`; `/processing` redirects there. Local analysis, hosted pending replies, review and immutable baselines require neither n8n nor Adaption. See [Workspace setup](WORKSPACE_SETUP.md) for the current journey.

The mock-first job service and inactive workflow below remain available as optional integration code through `/api/jobs`; `ProcessingWorkspace.tsx` is retained as a reference component rather than a separate product entry point. The job API uses its own records and does not replace the application's canonical workspace projects or approvals. No live service has been activated. The original separate preview described in the historical verification record has been superseded.

Node 22.23+ is required. This uses Node's experimental built-in SQLite API (a startup warning is expected). Local data is in `.scopelens/jobs.sqlite`, outside `public/`, ignored by Git, absent from the source archive, and chmod 0600 inside a default 0700 directory. It is not encrypted. Choose a private persistent directory with `SCOPELENS_DATA_DIR`; use the job API to retrieve baselines and delete jobs when finished. Cookies last 30 days, so export baselines before clearing browser cookies. Local files do not constitute cloud sync, accounts or team authentication.

Development permits mock jobs by default. A local production build requires `SCOPELENS_JOBS_ENABLED=true`. This switch alone does not permit paid inference. The API deliberately refuses Vercel/AWS Lambda ephemeral storage. Do not enable this preview on the existing Vercel site: it needs a persistent backend, real account authentication/authorization, operational retention/backups and distributed abuse limits before public hosting. No hosting changes have been made.

## Connect your n8n Cloud account

ScopeLens needs a workflow webhook, not your n8n password or n8n management API key. The import file is [scopelens-document-processing.json](../workflows/scopelens-document-processing.json). It is inactive and contains credential references/placeholders only.

1. In your n8n Cloud editor, create a workflow and choose **Import from File**. Import the JSON. Keep it unpublished/inactive while reviewing it. Labels can vary by n8n version.
2. Open **Brief job queued**, which is a Webhook node. Create a **Header Auth** credential whose header name is `X-ScopeLens-Webhook` and whose value is a new long random secret. Replace the inbound credential placeholder with this credential.
3. Copy the node's production webhook URL to the server's `N8N_WEBHOOK_URL`. Set `N8N_WEBHOOK_SECRET` to the same value. Current app dispatch permits only HTTPS `*.app.n8n.cloud` URLs. A custom n8n domain needs a reviewed explicit allowlist change.
4. Create a DIFFERENT long random secret (at least 32 characters). Set `SCOPELENS_WORKER_SECRET` on the app server. In n8n create another **Header Auth** credential, header name `Authorization`, value `Bearer YOUR_WORKER_SECRET`. Select it on **Process and update app status**.
5. Replace that HTTP Request node's URL with `https://YOUR-APP-BACKEND/api/jobs/worker`. It must be a reachable persistent application backend. Your Mac's `localhost` is not reachable from n8n Cloud. An approved temporary HTTPS tunnel to the local app can support a synthetic smoke test; no tunnel, deployment, paid service or public exposure has been started here.
6. Verify the Code node passes only `jobId`; the worker URL is fixed, never supplied by webhook callers. Check HTTP retry settings: three total attempts, five seconds between attempts, 40-second request timeout. The app independently limits provider attempts to three, uses 45-second leases, and rejects stale completions. Workflow timeout is 150 seconds.
7. Disable saving successful, failed, manual and per-node execution data. The file sets these options. Confirm them after import against your n8n plan/version; additionally redact execution data if available. Only opaque job IDs/status/attempt counts travel through n8n. Provider errors are sanitized. Never paste briefs, keys or cookies into pinned workflow data.
8. Review costs and obtain activation approval before publishing/activating the workflow. A production webhook works only once the workflow is published/active. For a manual, approved synthetic smoke test, use the test URL while the Webhook node is listening and restore the production URL afterward. The application accepts either `/webhook/` or `/webhook-test/` paths on the configured Cloud host.

n8n's documented [Webhook authentication](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.webhook) and [workflow settings](https://docs.n8n.io/workflows/settings/) describe the relevant controls. The JSON has been structurally checked and its Code-node contract executed locally; native import/execution against your n8n Cloud version is still required.

## Adaption configuration, privacy and cost gates

Set the server-only values in `.env.local`; never use `NEXT_PUBLIC_` for them and never put them in browser fields or workflow JSON:

```dotenv
SCOPELENS_JOBS_ENABLED=true
SCOPELENS_PAID_JOBS_APPROVED=false
SCOPELENS_PAID_EVAL_APPROVED=false
ADAPTION_API_KEY=
ADAPTION_MODEL=
ADAPTION_INPUT_USD_PER_MILLION=
ADAPTION_OUTPUT_USD_PER_MILLION=
SCOPELENS_EVAL_MAX_USD=
N8N_WEBHOOK_URL=
N8N_WEBHOOK_SECRET=
SCOPELENS_WORKER_SECRET=
```

Select a hosted model you can access. The read-only Adaption model catalog returned model IDs but null prices on this integration run. No reliable current USD rate or training price is claimed. Obtain actual rates/account terms before setting the two price variables. `stack/<slug>` IDs are supported by the API, but any stack configuration and provider data terms also need review.

The server calls the official [Adaption Responses API](https://docs.adaptionlabs.ai/api/resources/responses/methods/create) over HTTPS. Tool access, agentic memory and self-improvement are explicitly disabled; `store:false` requests no response history. These settings are not a guarantee about upstream retention or contractual training policies. Review the actual account/provider terms before sending confidential briefs. Live job submission requires explicit permission to send that brief for inference, in addition to the server cost gate. Inference consent is not training consent. No dataset upload or training API exists in this implementation.

The page displays a maximum-length planning allowance: up to 6,800 input and 6,000 output tokens per attempt, three attempts per live job. Formula in USD:

`3 × (6800 × input_rate + 6000 × output_rate) / 1,000,000`

For illustration ONLY, at input $1/M and output $2/M, this is **$0.0564/job**, or **$0.752 for the 40-call evaluation**. These are hypothetical rates, not Adaption prices. Tokenization/hidden provider overhead, billable failed requests and plan fees can change actual cost. The output token cap is enforced; input tokens use a planning allowance, not a tokenizer-derived hard limit. n8n subscription/execution costs are separate and depend on your plan. Free mock processing costs $0 in external service fees; local compute/storage are yours.

Only after reviewing the estimate and granting live-job approval should an operator set `SCOPELENS_PAID_JOBS_APPROVED=true`. The page will still require per-brief inference consent. The durable UTC daily live-job cap defaults to five, includes failed jobs, and survives deleting jobs. The cap and retry bound limit exposure but are not a provider-enforced USD budget. Keep provider-side spend limits in place for approved live use.

## Job contract and failure handling

| Endpoint | Authority and behavior |
| --- | --- |
| `GET /api/jobs` | Establish HttpOnly SameSite=Strict owner cookie; list only that owner's jobs and planning estimate |
| `POST /api/jobs` | Same-origin owner; bounded JSON; validated source; idempotent request UUID; create queued record |
| `POST /api/jobs/:id` `{action:"dispatch"}` | Owner only; run mock synchronously or send ID-only webhook; live extraction is asynchronous |
| `POST /api/jobs/worker` `{jobId}` | Separate Bearer worker secret; claim lease; extract, validate, update backend; return only status/attempts |
| `GET /api/jobs/:id` | Owner-only status/results; browser polls every two seconds |
| `POST /api/jobs/:id` `{action:"review",version,reviewed,saveBaseline}` | Owner-only optimistic version check; server generates baseline only after every finding is reviewed |
| `DELETE /api/jobs/:id` | Owner only; removes a non-processing job and baseline, without restoring live budget |

State progression: queued → processing → review → baselined. Transient network errors, 429s and provider 5xx permit retrying; schema failures, incomplete responses, invalid evidence structure, missing usage or non-transient provider errors terminate. A queued/processing/retrying job older than five minutes is marked failed on the next status read. Duplicate callbacks cannot create another baseline, and stale attempts cannot replace newer results.

The backend performs model schema validation, literal quote checks, clause-context expansion (including qualifiers), local exclusion/ambiguity supplementation, conservative conditional demotions and question deduplication by decision. This remains heuristic: exact quotes alone do not prove semantic correctness. Missing findings and unsupported claims never become evidence. Builder review does not convert uncertainty into confirmed scope.

If webhook acknowledgement is lost, the job remains persisted and the page offers redispatch. Reuse of a job ID cannot exceed three provider claims. A timeout may still be billable at the provider; exactly-once external billing is not claimed. Repeated transport failures/worker crashes can leave fewer than three successful claims before the workflow stops; status expiration reports this rather than spinning forever. Polling does not execute hidden background work. Retry by creating a new job only after inspecting the failure and any spend.

## Evaluation before fine-tuning

```sh
npm run typecheck
npm test
npm run eval
npm run eval:adaption
```

`eval` runs offline and writes [extraction-evaluation.json](extraction-evaluation.json). `eval:adaption` only prints the cost plan by default; missing rates yield `null`, never a fabricated zero.

The fresh [brief-extraction.json](../eval/brief-extraction.json) includes 20 fictional briefs (22 labeled targets): five exclusion cases, six ambiguity cases, three positive controls, two redundant-question cases and four frozen adversarial provider-output cases, including invented quotes and cherry-picked qualifiers. Labels were authored with the implementation and remain a development regression set. They have not been independently adjudicated and are not a held-out real-world accuracy claim. Exact target matching ignores final sentence punctuation only. The metric is target pass rate/recall, not precision over every possible requirement; redundancy checks compare decision IDs, not full semantic similarity.

The offline comparison measures the unchanged current rules/compiler versus the new validator; frozen adversarial outputs compare both verifiers on identical claims. Both cost $0 and measure local CPU latency. Live Gemini quality/cost and Adaption network latency are not represented by these timings. The approval-gated live runner compares the existing Gemini extraction prompt (shared verbatim with the Gemini route) on an Adaption model against the improved prompt/validator on that same model. This isolates a useful prompt/pipeline experiment but does not pretend to be a live Gemini-versus-Adaption price comparison.

After the user approves the shown estimate, set `SCOPELENS_PAID_EVAL_APPROVED=true`, actual token rates/model/key, and a reviewed positive `SCOPELENS_EVAL_MAX_USD`. Leave the live-job gate false if only evaluation is approved. Then an operator can run:

```sh
npm run eval:adaption -- --run
```

This sends only the checked-in fictional cases, makes at most 40 inference requests without automatic retries, and checkpoints scores, usage-derived cost and latency under ignored `output/adaption-live-evaluation.json`. It refuses to overwrite an existing paid-run checkpoint; review/archive that file before any rerun. The budget is a planning guard, not a hard billing guarantee. Provider usage reports input/output token cost for successful calls; failed calls and n8n fees are not included. No training is started. The baseline and candidate share a model but vary prompt and validation; the checkpoint preserves per-case results so differences can be reviewed rather than hidden in a single score.

**Fine-tuning recommendation:** defer. Independently label a larger untouched holdout, obtain approved real-model measurements, and inspect failures first. Prefer targeted prompt/validation fixes while they solve failures cheaply. Consider training only after repeatable residual errors justify it, authorized training data exists, and an actual training credit estimate has separately been approved. Never train on this evaluation set or confidential client briefs without explicit authorization.
