---
name: clean-module
description: Clean one module of the repo the way the Carmen agent (run-ai-agent) was cleaned - topic folders, files under the size limit, dead code removed, no behaviour change - as a stack of small PRs to develop. Use when asked to clean, tidy, split or restructure a module.
argument-hint: "<module id from docs/agents/module-cleanup.md>"
---

# Clean a module

`$ARGUMENTS` names one row of `docs/agents/module-cleanup.md`; that row's paths are the whole scope. Before the first edit, before each push, and when reviewing code: read `CODING_STANDARDS.md` in full and apply it.

The model is the AIO-528 stack (#1279 to #1288), which took `supabase/functions/run-ai-agent/index.ts` from 16,074 lines to a three-line entry, plus #1277 (untyped JSON config replaced by Zod readers) and #1561 (the gate that stops files growing back). Open two of those PRs before starting and copy their shape.

## Target shape

- **The entry only starts things.** `index.ts` calls `Deno.serve(handleRequest)`; a page or component file exports the component and composes named parts. The handler or component body reads as a short list of named steps (`.claude/rules/typescript.md`).
- **One folder per topic**, named in domain words (`request/`, `run/`, `executors/`, `tool-schemas/`, `llm/`, `approvals/`). Every source and test file is under its `max-lines` limit in `eslint.config.js`.
- **Code sits beside its only caller.** A single-consumer type or helper lives in its consumer's folder; shared contracts of one function live in one `contracts.ts`; code two functions import goes in `supabase/functions/_shared/<feature>/`, never the `_shared/` root (`.claude/rules/edge-functions.md`).
- **Tests sit beside their code**: `x.ts`, `x.test.ts`, and fixtures named `x.test-fixture.ts`.
- **Untrusted JSON is read once, through a Zod reader** that returns a domain type; no `as` casts or `Record<string, unknown>` past the boundary. Database code reuses `DbClient` and the generated types.
- **No dead code**: no file, export, branch, flag or prop that nothing reaches.

## Tenant isolation and access (mandatory)

AIOS is multi-tenant (`TENANT_ISOLATION.md`). A cleanup PR leaves who can see and do what exactly as it was:

- **Every moved query keeps its tenant filter.** Each service-role read or write keeps its `.eq("tenant_id", …)` from a trusted source (caller membership, never a request body), and each `// tenant-scope: <reason>` comment moves with its line.
- **Every moved path keeps its checks, in the same order**: authentication, tenant membership (`_shared/auth/`), role and super-admin checks, approval gates, and the outbound guards (`_shared/integration-guard.ts` and the Staging allowlists). A split never leaves a helper that a second caller can reach without those checks.
- **Allowlists and baselines move with the code.** When a counted read moves to a new file, move its entry in `scripts/tenant-scope-baseline.json` to the new path with the same or lower count. For `scripts/typecheck-baseline.json` run `pnpm typecheck:update` and check that its diff only renames paths or removes entries. Never add an exemption or raise a count.
- **No access changes inside a cleanup PR**: no migration, RLS policy, grant, role, permission persona, secret or env change. A security finding found on the way is reported to the thread and fixed in its own PR, with a test that fails on the old code.

## Steps

### 1. Claim and map

1. Branch from fresh `origin/develop`. List open PRs that touch the module's paths (`gh api -X GET search/issues -f q='repo:aios-co-il/aios is:pr is:open <path or topic>'`, and the open AIO-26 / AIO-95 PRs). Files in an open PR are out of this run; note them.
2. Measure the baseline for the module's paths: `pnpm exec eslint <paths> -f json` (count `max-lines` and unused-code warnings), file count, and `pnpm typecheck` diagnostics.
3. Find dead code. A candidate is dead only with proof that nothing reaches it: no import, no string reference (`functions.invoke('<name>')`, `fetch(.../functions/v1/<name>)`, route paths), no cron or trigger in `supabase/migrations/` (`cron.schedule`, `net.http_post`), no reference in `landing-pages` or `wa-gateway`, and no external webhook in `docs/`. An edge function, table or column without that proof stays and is listed in the PR body as a candidate for David.
4. Write the plan as an ordered list of PRs, one topic each (for example "extract the webhook parsers", "remove unused report helpers"). Report cross-module duplicates to the duplicate-code thread instead of merging them here.

Done when the plan names every over-limit file and every dead-code candidate in the module, each with the PR that handles it or the reason it stays.

### 2. Each PR

1. **Lock behaviour first.** Where the code has no test at its public seam (request payload, tool contract, rendered output), add a characterization test before moving anything, the way #1279 pinned all 235 tool contracts with a digest.
2. **Move, then change.** A cleanup PR moves and extracts without editing logic. A bug found on the way gets its own PR with a test that fails on the old code (rule 13).
3. **Keep every contract**: edge function names, request and response payloads, database writes, the order of side effects, tenant filters, authorization and approval checks, and log lines other tools grep.
4. **Delete only proven dead code**, and paste the proof (the searches and their empty results) in the PR body.
5. Keep each PR reviewable in one sitting; a pure move can be larger than a logic change.

Done when the PR's files match the target shape, no behaviour changed beyond what the body names, and every moved query and path keeps its tenant filter and checks (Tenant isolation and access).

### 3. Verify

Run, on the PR's head: `node scripts/check-tenant-scope.ts` with no new findings and the baseline total equal or lower, `git diff origin/develop... | grep -n 'tenant_id\|tenant-scope'` to confirm every removed tenant filter reappears in a moved line, the module's tests (`deno test -A --no-check --node-modules-dir=none <function dir>` for edge code, `pnpm exec vitest run <paths>` for `src/`), `pnpm typecheck` with no new diagnostics, `pnpm exec eslint <changed files>`, `node scripts/check-lint-regressions.ts origin/develop`, `pnpm test:guards`, `pnpm format:check`, and `pnpm build` when `src/` changed.

Done when everything passes and the module's `max-lines` and unused-code counts are equal or lower than the baseline.

### 4. Open the PR

Open it to `develop` with `/create-pr`, titled `refactor(<scope>): <what> [AIO-xx]` (`[AIO-TBD]` while no issue exists). The body states `Behaviour changes: none` or lists each one, `Tenant scope and access: unchanged` with the check-tenant-scope result, before and after counts, its place in the stack and merge order, and the verification run. Merge per `docs/agents/releases.md` (`agent-merge` after step 3 passes on the current head), refresh the next PR in the stack after each squash merge, and check the module's main flow on Staging once it lands.

### 5. Close the module

Done when every source file in the module's paths is under its limit or listed in its row with a reason, every dead-code candidate is removed or listed for David, and the module's row in `docs/agents/module-cleanup.md` shows its status and PR links.
