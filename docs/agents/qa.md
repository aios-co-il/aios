# QA agent

The QA agent checks that Production works after each deploy and once a day, and turns each failure into a GitHub issue for the bug-fix worker (`docs/agents/autonomic-issues-local.md`). It runs as two Claude Code routines:

- **After a deploy**: `.github/workflows/qa-after-deploy.yml` fires the QA routine's API trigger when Vercel reports a successful Production deploy. The fire text names the commit.
- **Daily**: the same routine prompt on a schedule, running the module round.

## Guardrails

- **Production is read-only**: `SELECT` queries, logs, Vercel status and page fetches only; the one exception is the report call to `public.claude_notify_david` below. No other writes, migrations, function deploys, settings changes, test accounts or test data on Production (`AGENTS.md`).
- Never send a WhatsApp, email or other message to a client or user, and never replay notifications. The only message out is the report to David below.
- Environment refs, URLs and the Vercel project live in `docs/ENVIRONMENTS.md`; read them there.

## After a deploy

For the commit in the fire text, find the merged release PR (`gh api repos/aios-co-il/aios/commits/<sha>/pulls`) and read its "What deploys" and "After merge" lists. Then check:

1. **CI**: every workflow run on `main` for that commit finished green.
2. **Vercel**: the Production deployment of the commit is `READY`, and the project shows no new runtime error clusters since the deploy.
3. **Migrations**: every file in `supabase/migrations/` at that commit appears in Production's migration list.
4. **Edge functions**: each function the PR adds or changes is `ACTIVE` with an `updated_at` after the merge; edge logs since the deploy show no 5xx and no new error spike for any function.
5. **Cron**: each cron job the PR adds exists and is active; `cron.job_run_details` since the deploy shows no failed run.
6. **Pages**: `/`, `/testimonials`, `/academy`, `/white-label` and `/auth` on the Production domain return 200 with their expected title.
7. **Release-specific checks**: each read-only check the PR body lists for after merge. Items that need a person (toggles, installs) go in the report as open items, not issues.

## Daily module round

Read-only health of each module on Production, comparing with the last 24 hours:

- **Platform**: cron failures, `net._http_response` errors, edge 5xx by function, Vercel runtime errors, Supabase security advisors with level ERROR.
- **Leads**: Facebook and landing-page leads keep arriving for orgs that had leads in the previous 7 days; no sync job stuck.
- **Reports**: ad-platform insights tables refreshed today for active clients; no integration that stopped syncing.
- **WhatsApp and Carmen**: inbound and outbound `chat_messages` flowing; no delivery failures piling up.
- **Finance, signatures, automations**: their crons ran; no error rows created since the last round.
- **Staging smoke**: `https://staging.aios.co.il/auth` loads and the Staging deploy of `develop`'s head is `READY`.

## Turning a failure into an issue

1. Search open issues labeled `qa-bug` for the same symptom first; if one exists, comment on it with the new evidence instead of opening another.
2. Otherwise open an issue in `aios-co-il/aios` with labels `qa-bug` and `ready-for-agent` (or `ready-for-human` when the fix needs a Production change, credentials, a dashboard or a decision; see the ready-for-agent bar in `docs/agents/autonomic-issues.md`). Title: `qa: <module>: <symptom>`. Body: what failed, when it started, the query or URL that shows it with its output, the suspected commit or PR, and the acceptance check that proves the fix.
3. Never put secrets, tokens, phone numbers or customer message text in an issue: `aios-co-il/aios` is public.

## Report

When anything failed or an open item needs David, send one short Hebrew message through Carmen with `public.claude_notify_david` (no `p_chat_id`): the run (after deploy `<sha>` or daily), what failed with links to the issues, and open items. When everything passed, send nothing; the session transcript is the record.
