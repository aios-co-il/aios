# Database and edge-function deploys (Supabase Branching)

Migrations in `supabase/migrations/**` are applied by the Supabase GitHub integration (project `nzuaubfalileuihehlso`, "Automatic branching" + "Supabase changes only", "Deploy to production" on, with `main` as the production branch).

- **PR that changes `supabase/`:** gets its own isolated preview branch and a `Supabase Preview` check. No label and no lock; PRs deploy in parallel. Branches are secretless, so set a dev-scoped secret only when testing an integration (`supabase/DEV_SECRETS.md`).
- **PR that does not change `supabase/`:** gets no branch; its Vercel Preview uses the persistent `develop` branch.
- **Renumbering a migration on an open PR:** the preview database keeps the old version, so `Supabase Preview` fails with `Remote migration versions not found`, and resetting the branch fails with `out of shared memory`. In that preview database only, drop what the migration created and delete its row from `supabase_migrations.schema_migrations`; the check passes on the next push.
- **Edge functions deploy to a branch only if declared** as `[functions.<name>]` in `supabase/config.toml`; `_shared/outbound-guard/install.test.ts` fails on a function folder without an entry.
- **Merge to `develop`:** the persistent `develop` branch applies migrations and deploys declared functions whose own folder changed. After a change only under `supabase/functions/_shared/**`, `.github/workflows/staging-edge-shared-redeploy.yml` redeploys declared importers to the Staging branch (transitive static `import` / `export … from` only — not dynamic `import()`). **Dispatch:** `workflow_dispatch` on `develop` with `functions` (comma-separated slugs) or `shared_paths` (comma-separated `_shared` repo paths); hub files can fan out to hundreds of slugs — prefer explicit `functions` for targeted redeploys. Until that workflow is on `develop`, touch each importer folder or add a `// redeploy trigger` line so the integration rebundles it.
- **Push to `main`:** the Supabase GitHub integration applies migrations and deploys declared functions to Production. Only functions declared as `[functions.<name>]` in `supabase/config.toml` deploy, so declare every new function there.
- **SQL tests:** `.github/workflows/sql-tests.yml` runs every `supabase/tests/*.sql` with `psql -v ON_ERROR_STOP=1` against a throwaway `supabase db start` database (all migrations plus the dev seed), with no secrets and no hosted project. It runs on every push to `main`, and on PRs and merge-queue runs that change `supabase/**`; other PRs skip it and report success. A test creates any user, tenant or row the dev seed lacks instead of assuming Staging data. Locally: `supabase db start`, then the same `psql` loop against `postgresql://postgres:postgres@127.0.0.1:54322/postgres`.
- **Types:** regenerate `src/integrations/supabase/types.ts` with `scripts/gen-types.sh`; `check-supabase-types.yml` regenerates the types from a throwaway local database and fails when `types.ts` or `supabase/functions/_shared/database.types.ts` is stale; `ci-frontend.yml` runs it when migrations or either types file change.

### GitHub config

| Kind                                  | Name                                                                                            |
| ------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Environment variable                  | `SUPABASE_PROJECT_REF` (`staging` environment, used by the mirror, type check and render drain) |
| Repo variable                         | `PROD_PROJECT_REF`                                                                              |
| Environment secret                    | `DB_PASSWORD` (per environment)                                                                 |
| Repo secret                           | `BASE_ACCESS_TOKEN`                                                                             |
| Branch protection (`develop`, `main`) | PR required; 1 approving review; merge restricted to authorised humans                          |
| Required checks                       | `Supabase Preview` replaces the removed `Staging deploy result`                                 |
