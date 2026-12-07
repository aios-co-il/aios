# Autonomic pipeline: AIOS-specific additions

Read alongside `docs/agents/autonomic-issues.md`. While Linear is not in use, the tracker is **GitHub issues** in `aios-co-il/aios`: read [`references/github.md`](references/github.md) for every "per Tracker specifics" step.

## Fix worker

- Only the fix firing runs as a routine; QA (`docs/agents/qa.md`) files issues already labeled, so no triage firing runs. An issue without a triage label is skipped.
- Eligible issues are open, labeled `ready-for-agent`, with no assignee and no open linked PR; `qa-bug` issues go first within the same priority.

## Guardrails

- **Branches and PRs**: follow `docs/git-conventions.md` for branch names and PR titles, and `AGENTS.md` for PR targets and merge approval.
- **Production is off-limits**: no Production SQL, migrations, or data writes; database fixes go to Staging first. Issues needing a Production change are `ready-for-human`.
- **WhatsApp**: never resend or backfill missed notifications; delivery fixes ship code only. Issues requiring a send are `ready-for-human`.
- **Verification**: follow `docs/agents/development.md` and `docs/agents/releases.md` for checks, branch freshness, and preview reporting before opening the PR.
- **Replies**: keep tracker comments and PR descriptions to at most 3 short sentences.
