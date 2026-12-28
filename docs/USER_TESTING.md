# Fresh-user study protocol — results pending

No independent user sessions or testimonials have been collected in this implementation session. Automated browser exercises are recorded separately and must not be represented as human research.

Recruit 5–8 intended users (freelancers/builders and people acting as clients). Use fictional briefs and consent before collecting observations. Do not send their confidential material to providers. Give each participant only the app URL and a task, without explaining the controls.

Tasks:

1. Create a project from a new brief; identify one exclusion and one uncertain requirement.
2. Find a finding's original message and determine whether the client or freelancer supplied it.
3. Resolve a contradictory budget without silently replacing evidence.
4. Share a client link. In a separate role/session, send a partial response and an undecided answer.
5. Find, review and apply/reject the response as the builder.
6. Record a baseline; preview a partial removal and exclusion reversal; discard once, then apply selected reviewed changes.
7. Compare versions and export a client scope pack. Find which details remain undecided.

Record actual completion, help requests, errors, confusing labels, observed duration (if timed), and whether the exported pack matches the reviewed version. Do not infer satisfaction or time savings from test completion. Keep participant identities private and summarize only with permission.

Use one row per participant:

| Anonymous ID | Role | Completed without help | First point of confusion | Error/recovery | Export matched scope | Changes suggested |
| --- | --- | --- | --- | --- | --- | --- |

Leave results empty until sessions happen. Prioritize fixing repeated confusion before adding features. Independently adjudicate the evaluation fixtures with two reviewers where feasible, recording disagreements and failures rather than changing gold labels to fit output.

The neutral participant handout is `FRESH_USER_TASKS.md`. Include the new source-blind-spot and sender-confirmation tasks. The adjudication tooling and frozen input-only packet are documented in `HOLDOUT_REVIEW.md`; `docs/holdout-status.json` intentionally has zero measured cases until real labels are supplied.
