# AIOS environments

**There IS a development environment. Never tell David or Carmen that it does not exist.**

What to say when asked:

- Yes — the development environment is the Vercel Preview URL of the current branch. It talks to AIOS Staging.
- Staging is git branch `develop`. Production is `main` only.
- A Cloud Agent checkout whose `.env` still points at Production is expected. That local `.env` is not the development environment.

Standing rule for every agent and human:

```
NEVER MODIFY PRODUCTION DIRECTLY.
Feature → Preview → Staging → Production
```

Keep secrets and Supabase project refs **outside documentation**; use placeholders for them. Public frontend URLs below are navigation references, not proof of deployment health:

```
SUPABASE_STAGING_PROJECT_ID=<configured-outside-git>
SUPABASE_PRODUCTION_PROJECT_ID=<configured-outside-git>
STAGING_DOMAIN=<configured-in-vercel>
PRODUCTION_DOMAIN=<configured-in-vercel>
```

When a task finishes, **always send David the development environment link**: the Vercel Preview URL for the feature branch. For work on `develop`, send `https://staging.aios.co.il`.

## Canonical URLs

Work branches follow [Git conventions](git-conventions.md#branch-naming); each receives its own Vercel Preview.

| Environment                  | Git         | Frontend URL                                                                             | When it updates          |
| ---------------------------- | ----------- | ---------------------------------------------------------------------------------------- | ------------------------ |
| **Production**               | `main`      | `https://aios.co.il`                                                                     | merge to `main`          |
| **Staging (persistent dev)** | `develop`   | `https://staging.aios.co.il` (also `https://after-lead-git-develop-aios-crm.vercel.app`) | merge to `develop`       |
| **Feature Preview**          | Work branch | `https://after-lead-git-{branch}-aios-crm.vercel.app`                                    | push to that branch only |

### Staging domain

Staging is served at `https://staging.aios.co.il`, the Staging Auth `site_url` (`[remotes.develop.auth]` in `supabase/config.toml`). The Vercel branch alias `https://after-lead-git-develop-aios-crm.vercel.app` serves the same deployment.

**Important:** A feature-branch Preview does **not** update when you merge elsewhere. After merge to `develop`, use **Staging** — not an old branch URL.

`after-lead-aios-crm.vercel.app` is a **Production** alias, not Staging.

### Marketing site

The marketing paths (`/`, `/testimonials`, `/white-label`, `/academy`, `/academy/<slug>`, their files under `/landing/`, `/api/preview`, which the editing screen's preview pane opens, and the crawler files `/robots.txt`, `/sitemap.xml` and `/llms.txt`) are the `site/` app of `aios-co-il/landing-pages` (docs/site-cms-plan.md §3.6). This app's `vercel.json` rewrites them by host, ahead of the SPA fallback:

| App host                       | Site project        | Site host                         | Reads           |
| ------------------------------ | ------------------- | --------------------------------- | --------------- |
| `aios.co.il`, `www.aios.co.il` | `aios-site`         | `https://site.aios.co.il`         | AIOS Production |
| `staging.aios.co.il`           | `aios-site-staging` | `https://site-staging.aios.co.il` | AIOS Staging    |

- **Staging arrangement:** landing-pages has only `main`, so Staging is a second Vercel project on the same repo and Root Directory (`site`), deployed from `main`, whose variables point at Staging: `AIOS_API_URL=https://api-staging.aios.co.il` and `AIOS_SITE_ID` = the Staging `site_sites` id. A host switch inside one project was rejected: its page cache is per path, so two hosts would share one cache. Each project sets `SITE_ASSET_PREFIX` to its own host, so its `/_next/` files load from there.
- Both site hosts are attached explicitly, which wins over the `*.aios.co.il` wildcard of the landing pages.
- Vercel answers a path from a file before any rewrite, so the build serves the SPA from `dist/app.html` and removes `dist/index.html` on Vercel (`vite-plugins/appEntryFile.ts`). Where no host rule applies (a branch Preview), `/` opens `/auth`.
- A signed-in visitor to `/` is sent to `/auth` by a script on the site's home page (the session is in this origin's storage under the rewrite), and `/auth` sends them to their app home.
- Edge secret `SITE_ORIGIN` (per Supabase environment: the site host above) lets the Claude/Carmen site tools return preview links; the app's `VITE_SITE_ORIGIN` does the same for the editing screen's preview pane.

### Landing pages

The separate repo `aios-co-il/landing-pages` (Vercel project `landing-pages`) holds each org's pages as `landing-pages/<tenants.subdomain>/<slug>/` and serves them on `https://<subdomain>.aios.co.il/<slug>` through the wildcard domain `*.aios.co.il`. Hosts attached to `after-lead` (the apex, `www`, `staging`) take precedence over the wildcard. Each site's `site.json` names its org and client; the repo's only database access is the anon call to `landing_page_client_matches`, which its checks run against AIOS Production before a page is published.

Leads: a site set to send its leads through AIOS posts each form to the `landing-lead-intake` edge function with the `x-landing-secret` header. The function reads the page's row in `landing_pages` and delivers the lead to the org's CRM, the page's webhook, or both, and records it in `landing_leads`. The secret `LANDING_LEAD_INTAKE_SECRET` is set once per environment in Supabase and under the same name in the `landing-pages` Vercel project; an unset secret refuses every lead. A landing page is a Workshop project (`payload.project_type` `landing`, department `web`); its settings panel saves the client's subdomain, the page's address and its lead destination through `landing_page_save_settings`, the only writer of a page's webhook URL. Carmen builds and publishes a page through GitHub with the Production-only Supabase secret `LANDING_PAGES_GITHUB_TOKEN` (a fine-grained token for `aios-co-il/landing-pages`: Contents and Pull requests read/write, Deployments read); `LANDING_PAGES_REPO` names another repository. The build reads its preview from the `landing-pages` Vercel project by commit, with the `VERCEL_LANDING_*` secrets below, and falls back to GitHub's Deployments API when they are not set. Staging has no token and its outbound guard blocks GitHub, so building is refused there. A site's custom domain is attached to the `landing-pages` Vercel project by the `landing-domain` edge function with the Production-only Supabase secrets `VERCEL_LANDING_TOKEN` (a Vercel token that can manage the project's domains), `VERCEL_LANDING_PROJECT_ID` and `VERCEL_LANDING_TEAM_ID`; outside Production, or without them, it answers that connecting a domain is available in Production only, and Staging's outbound guard blocks Vercel too.

The in-app amber frame (subtle yellow border glow) marks Staging/Preview — no header space taken.

## Flow (staging-first)

```
Work branch (named per docs/git-conventions.md)
    → Vercel Preview (optional — quick check on this branch)
    → merge to develop
    → Staging (staging.aios.co.il) — verify full picture
    → merge develop → main
    → Production (aios.co.il)
```

**`develop` is the release candidate.** `main` only moves after Staging is verified.

**Branch freshness (required):** every PR must contain the latest tip of its base before merge. Cloud Agents `git fetch origin <base>` and merge/rebase before opening or updating a PR. Enforced by the ruleset rule "Require branches to be up to date before merging" on `develop` and by check `Branch contains latest main` on `main`.

**Staging stays current:** history is linear on `main` and `develop` (see `.github/rulesets/develop.json`), so nothing merges between them. A Production hotfix PR targets `main`, then a second PR cherry-picks it onto `develop`. On every push to `main` or `develop`, workflow `Check develop has main` fails if a `main` commit has no patch-equivalent on `develop`; port it before the next release.

| Git         | Deploy             | Data                                                      |
| ----------- | ------------------ | --------------------------------------------------------- |
| local       | `pnpm dev`         | [Local development](#local-development) uses AIOS Staging |
| Work branch | Vercel Preview     | AIOS Staging (every Preview deploy)                       |
| `develop`   | Persistent Staging | AIOS Staging Supabase                                     |
| `main`      | Production         | Production Supabase                                       |

### Local development

Local `pnpm dev` is frontend-only and talks to the remote Supabase project selected by the active Vite environment. The tracked `.env` points to Production, so override `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` with AIOS Staging values through `.env.local` or an exported `.envrc`, and set `VITE_APP_ENV=staging`. Restart `pnpm dev`, confirm the effective Supabase URL is the Staging project and the amber environment frame is visible, then create test data.

`APP_ENV`: `development` | `preview` | `staging` | `production`. Unset is treated as **production** so existing deploys stay unchanged.

## Configuration and verification

The following setup is documented for these environments; Vercel variables, Supabase settings, credentials, DNS, and live data freshness must be verified in their owning services before being reported as healthy:

- Vercel Production on `main` (Production env rows unchanged)
- GitHub `develop` branch
- **Every Vercel Preview** (all feature branches + `develop`) uses AIOS Staging credentials
- `APP_ENV=staging`, `VITE_APP_ENV=staging`, `STAGING_SAFE_MODE=true` on Preview
- Staging auth allows `http://localhost:8080` and `https://*.vercel.app`; email signup autoconfirm is on
- WhatsApp send paths go through `IntegrationGuard`
- Staging / Preview / Dev visual banner via `VITE_APP_ENV`
- Staging (`develop`) is a persistent Supabase branch; the Supabase GitHub integration applies migrations and deploys declared edge functions on merge to `develop`

## Code, data and deployment synchronization

- Code: feature → reviewed Preview → `develop` → verify → approved `main` release. Main hotfixes automatically merge back into develop. Conflicts fail visibly; no force-push or “ours/theirs” overwrite is used.
- Vercel builds each environment from source with its own variables. Never promote a Preview build containing Staging URLs to Production.
- Data: `scripts/staging-data-manifest.json` lists the mirrored business tables, including clients, report definitions/records, SEO, WooCommerce, analytics and permissions. The `sync-staging-data.yml` workflow runs only on `workflow_dispatch` (the nightly schedule was removed with the move to Supabase Branching); Staging deploys do not run it. A failed run stays red, names the failing phase or table with the database error message, and ends with a step summary of tables and row counts.
- Every source request uses the Supabase **read-only** query endpoint. Fingerprints detect changes even if `updated_at` was not maintained. Only changed rows are transferred. Parent rows load before children. Deletion mirroring requires explicit approval and a manual `--apply-deletes` run; runs only insert/update. Import transactions restore the prior USER-trigger state and keep FK checks enabled.
- A newer Staging revision supersedes an older deployment/mirror run. Each completed import transaction keeps its row checkpoint; the new run closes the gate, verifies containment, and resumes. Report definitions/records and their dependency chain load before unrelated history tables.
- Staging-only test rows are retained. Existing Staging schema, RLS policies, function bodies, operational queues, credentials and environment/agent connections are not replaced by a data refresh. New user IDs are provisioned for data/RLS relations without cloning passwords or sessions; existing Staging logins remain unchanged. A new identity that matches an old Staging invitation fails reconciliation rather than activating the invitation's permissions. New integration parent rows are inactive placeholders until configured in Staging.
- The video job queue `marketing_runs` is one of those operational queues, so it is not mirrored. The render worker drains it on Staging and on each PR preview, and a Production run mirrored in as queued would be made and paid for a second time there. Every run the Staging drain claims was created on Staging. The rows mirrored before the queue was excluded are marketing-pipeline runs with no `kind`, which `claim_video_run` never takes (read-only check on 2026-10-28: 57 of Staging's 66 rows, none queued or running).
- Structural differences fail preflight instead of replaying Production's migration history over Staging. The additive reconciliation SQL adds the observed missing report columns only.
- Import joins use equality on validated non-null keys so PostgreSQL can use primary-key lookups; typed batch rows are expanded once with `jsonb_populate_recordset`.
- Legacy IDs are aligned only for reviewed, unambiguous logical keys in module permissions, menu items, monthly SEO updates and global skills. The transaction refuses inbound foreign keys or a canonical ID already in use, preserves record fields, records the ID mapping privately and suppresses user-trigger side effects. Conflicting Carmen instructions and referenced route/tag IDs remain explicit rejections.
- Historical source user IDs whose Auth account is gone are represented by banned Staging identities with non-deliverable `@staging.invalid` addresses; passwords, sessions and invitation grants are never reconstructed.
- An invalid row no longer rolls back every valid row in its batch. The bulk transaction falls back to row-level subtransactions only for data constraint errors. Rejected source projections are retained privately in `environment_sync.rejected_rows`, with schema-only error metadata; their checkpoints are not advanced. They retry automatically, and a run with any rejection remains red. Gate, permission, timeout and bookkeeping errors still abort the transaction.
- `environment_sync.table_state` contains the last successful sync per table. A red workflow is an incomplete sync and must not be described as up to date. Previously cloned rows that were already deleted from Production before the first managed sync need explicit baseline reconciliation; they are not silently deleted as presumed test data.

## Public API address

Each Supabase project's API can be reached on its `https://<ref>.supabase.co` address and, where configured, a custom domain: `https://api.aios.co.il` for Production, `https://api-staging.aios.co.il` for Staging. Code takes the address from configuration, so a region move changes only DNS and these values:

- **Frontend:** `VITE_SUPABASE_URL` (Vercel). Production uses the custom domain. Where it is a custom domain, `VITE_SUPABASE_PUBLISHABLE_KEY` must be the project's JWT key: Carmen's replies show a stored picture only from this environment's storage, and the key is what names the project's supabase.co address (`src/components/ReplyMarkdown/replyImageSource.ts`). With any other key the app logs one console error and shows those pictures as links.
- **Tracked `.env`:** `VITE_SUPABASE_URL` is Production's custom domain. The Production Carmen Android app and the Production extension build from it (§ Carmen Android app, `extension/README.md`), and local `pnpm dev` uses it unless overridden.
- **Edge functions:** `PUBLIC_API_URL` (Supabase edge secret) is the address handed to anyone outside the project: webhook and MCP URLs, magazine feeds, agent callbacks (`_shared/public-api/url.ts`). Unset, it falls back to `SUPABASE_URL`, which Supabase sets to the supabase.co address. A function calling its own project keeps using `SUPABASE_URL`, the only origin the Staging outbound guard allows.
- **Database:** cron jobs and SQL functions read the Vault secret `project_url`; a database without it, such as a fresh Preview branch, makes no call.
- **Render worker:** `PUBLIC_API_URL` in the Droplet env adds the custom domain to the project's media hosts (`render-worker/README.md`).

## WhatsApp gateway module

The WhatsApp gateway module is its own site (repository `aios-co-il/wa-gateway`), opened from the AIOS menu item "שער ווטסאפ" (`/wa-gateway`). The `wa-gateway-sso` edge function signs the user in there with a one-time token for their AIOS account, so each environment's gateway site must use that same environment's Supabase project. The edge secret `WA_GATEWAY_URL` holds the gateway address of that environment; unset, the menu item shows an error, Carmen cannot open a WhatsApp line, and the functions log `WA_GATEWAY_URL is not set`. A host other than the gateway's own two must also be in `WA_GATEWAY_ALLOWED_HOSTS`.

## Staging outbound containment

- Every edge function deploys through `<name>/entry.ts` (its `entrypoint` in `supabase/config.toml`), which imports `_shared/outbound-guard/install.ts` and then `./index.ts`, so the guard wraps `fetch` **before** any other module loads. A new function needs both the file and the `entrypoint` line. It is active on every project whose `SUPABASE_URL` is not Production's supabase.co address (the `develop` branch and PR preview branches) and does nothing on Production. Copied `APP_ENV` values and secrets cannot turn it off, and `install.test.ts` fails when a declared function skips the guard.
- The guard blocks external messages, publishing, arbitrary webhooks and calls into another Supabase project, by supabase.co address or `api*.aios.co.il` custom domain (`_shared/public-api/hosts.ts`). Explicit read-only analytics endpoints and the approved AI/agent endpoints stay available.
- **WhatsApp test exception:** direct sends (Green API `sendMessage`/`sendFileByUrl`/`sendFileByUpload`, including the per-instance `{id4}.media.greenapi.com` upload host, Manus `send/text|image|file`, Meta Cloud `/messages`) pass only when the single recipient exactly matches a number in the Staging Supabase secret `STAGING_ALLOWED_PHONE_NUMBERS` (David: `972507677613`). Unset means every send stays blocked; groups, other numbers and unparseable bodies are always blocked. The logic lives in `staging-whatsapp-test.ts`, and the same secret drives `checkWhatsAppSend` in `integration-guard.ts`. Never add it to the credential sync allowlist.
- Database HTTP requests are blocked at `net.http_request_queue` (`supabase/ops/install_staging_outbound_guard.sql`, with the `environment_sync.safety` table from `install_staging_data_mirror.sql`; installed on the `develop` branch). Once all live Edge bundles are downloaded and verified, requests to this Staging project's guarded functions are permitted so internal processing can work.
- Staging runs on test users, not customer data: the `develop` branch has no recorded containment verification, so the mirror's gate stays closed.
- `verify-staging-containment.py` checks every live entrypoint and its reviewed source before setting `environment_sync.safety.outbound_blocked=true`. Each sync compares the current function versions with the verified versions; a changed deployment closes the gate. Deployments also close the gate before changing code, and import transactions recheck it before writing.
- A complete source attestation can be reused only when all function files and all live function IDs/versions remain identical. The database HTTP guard is still checked. Credential synchronization compares the allowlisted secret digests and avoids rewriting equal values, since a secret write increments every live function version.
- The first full data sync requires a successful complete Staging deployment and containment verification. A green frontend Preview or passing local tests alone does not establish that business data is synchronized. Check the deployment, mirror workflow, and per-table timestamps before describing Staging as current.
- Keep production WhatsApp/Meta credentials out of Staging. Platform authentication email settings are separate from automation delivery; automated Auth invite/recovery calls from Edge are also blocked.
- **Never mix WhatsApp connections:** Manus (`manus_wa` = Carmen) ≠ Green API (`green_api` = operator). Carmen group sync must never load the full `whatsapp_groups` table. See `.cursor/rules/whatsapp-connections.mdc` and `docs/agents/carmen.md`.

### Google login on Preview / Staging

Two gates — both must pass:

1. **Vercel SSO** — opening a `*.vercel.app` Preview URL redirects to Vercel login first. Sign in with the team Vercel account, then you reach `/auth`.
2. **Google OAuth** — the app talks to **AIOS Staging** Supabase (not Production). In [Google Cloud Console](https://console.cloud.google.com/) → APIs & Services → Credentials → the AIOS OAuth client → **Authorized redirect URIs**, add the Staging callback exactly as shown in **Supabase → AIOS Staging → Authentication → Providers → Google** (format: `https://<SUPABASE_STAGING_PROJECT_ID>.supabase.co/auth/v1/callback`). Keep the Production callback too — add, do not replace.

Supabase Staging already allows `https://*.vercel.app/**` as redirect URLs. Google does **not** accept `*.vercel.app` wildcards — only the Supabase callback URI above.

**Workaround:** email + password on Staging works if Google is not configured yet.

The Chrome extension signs in with the same Google provider and returns to its `chromiumapp.org` address, listed per project in `supabase/config.toml` (`extension/README.md`, "התחברות עם Google").

Branch protection on `main` / `develop` is a GitHub settings change; the freshness and shared-agency guards must be required. Local checkouts still need Staging variables before running the frontend.

### Microsoft login

Sign in with Microsoft uses Supabase Auth's Azure provider (`[auth.external.azure]` in `supabase/config.toml`) with the same Entra ID app as `microsoft-auth`; its supported account types must include personal Microsoft accounts. `MICROSOFT_CLIENT_ID` and `MICROSOFT_CLIENT_SECRET` must be in `supabase/.env.preview` and `supabase/.env.production` before the provider config merges (AIO-340). In Azure → App registrations → the AIOS app → **Authentication → Redirect URIs**, add each environment's Supabase callback (`https://<project-ref>.supabase.co/auth/v1/callback`) next to the `microsoft-auth` callback. Per-PR Preview branches get new project refs that are not registered, so test Microsoft login on `develop`.

## Video render workers

The render worker claims paid media jobs (`marketing_runs`) for one environment at a time:

- **Production:** only a Droplet container built from `main` (`render-worker/README.md`, "One container per environment").
- **Staging:** `.github/workflows/render-worker.yml` runs `develop`'s worker every 10 minutes. One REST request first checks for a waiting run, and the run installs nothing when there is none. It runs in the `staging` environment and reads the Staging ref from that environment's `SUPABASE_PROJECT_REF` variable.
- **PR previews:** `.github/workflows/render-worker-preview.yml` drains a PR's own Supabase preview branch, found under `PROD_PROJECT_REF`, on every push and on "Run workflow", and keeps listening 15 minutes after the queue empties.

Neither GitHub drain claims Production runs. Both resolve their service key with `BASE_ACCESS_TOKEN` before anything from the branch is checked out or installed. A Staging or preview tenant with real provider keys pays for the jobs these drains run.

## Agent working rules

1. Branch from `develop`. Hotfixes David asked for on Production may branch from `main`.
2. Implement on the feature branch. Never commit to `main` directly.
3. Open a PR **to `develop`**, following `AGENTS.md` and `docs/agents/releases.md`. Send the Vercel Preview URL and in-app path.
4. After merge to `develop`, verify on Staging (`staging.aios.co.il`).
5. Release PR **`develop` → `main`**, merged by a human (the Supabase GitHub integration applies migrations and deploys declared functions to Production).
6. `Check develop has main` runs on `main` and `develop` pushes; `Branch contains latest main` accepts a `develop` → `main` PR when every `main` commit has a patch-equivalent in `develop` (`scripts/main-missing-from.sh`), since rebase-merges give equal patches different SHAs. A release PR is rebase-merged (or fast-forwarded by a bypass actor) and must contain the current main revision and the exact Staging changes approved for release; review its file diff before merge.
7. Database fixes, including schema, are applied on Staging first. Do not run Production SQL before Staging verification.
8. Do not resend old WhatsApp notifications while fixing delivery. David must explicitly approve that backfill.

## Development agents (Preview / Staging)

Vercel Preview is the development environment. It talks to **AIOS Staging**, never Production. Do not “fix” Preview by pointing it at Production.

| Seat                               | Works on Preview today?                                         | Why                                                                                                                                        |
| ---------------------------------- | --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Carmen (internal / `run-ai-agent`) | Yes                                                             | Staging has the tenant, agent, and OpenAI path                                                                                             |
| Cursor / Grok Cloud seats          | Only if Staging `CURSOR_API_KEY` is a **valid Cursor User key** | Launch via `api.cursor.com`                                                                                                                |
| Codex Direct                       | Only if Staging has **ChatGPT Workspace** secrets               | `CHATGPT_WORK_AGENT_TRIGGER_ID` + `CHATGPT_WORK_AGENT_TOKEN` (or `CODEX_WORK_AGENT_*`) — `api.chatgpt.com/v1/workspace_agents/.../trigger` |
| Knights Round Table                | Cursor + Grok (Cloud) + Codex (Workspace)                       | Parliament fans out to configured seats                                                                                                    |

How we keep them working:

1. **The database is not the Edge secret store.** A Staging DB clone brings `tenant_integrations` (OpenAI / Carmen). It does **not** bring Edge Function secrets. The Management API only returns SHA-256 hashes, so values cannot be read back from the dashboard/API.
2. **Copy from Production, do not re-type.** The gated function `copy-edge-secrets-to-staging` runs on Production, reads allowlisted agent secrets from `Deno.env`, and writes them to Staging. WhatsApp / Meta / project keys stay out. David is not asked to paste keys.
3. **Health probe.** Call `agent-channel-send` with `action=channel_health` to see whether the Cursor and Codex keys are accepted. The chat shows no banner about it: it names a connection problem only when no connection answers ("אין שום חיבור פעיל"). After a copy, hashes of the allowlist should match Production; no function redeploy is required.
4. **After a copy:** from Preview → Command Center, send a one-word ping on Cursor Direct or the table. Expect `agent_channel_sessions.external_url` and no 401.
5. **Region move.** `copy-edge-secrets-to-project` copies every Production secret except the platform-managed `SUPABASE_*` ones, Meta, WhatsApp and Manus included (unlike step 2), to a replacement project in the same organization. It copies only to a ref listed in the Production secret `SECRET_COPY_TARGET_REFS`; unset, it refuses every target. The caller passes a Supabase access token that manages both projects; the response lists names copied and names missing, never values. Unset `SECRET_COPY_TARGET_REFS` once the move is done.

## Carmen Android app

- `mobile/carmen-android` has three variants that install side by side. **Staging** (`co.il.aios.carmen.staging`, "Carmen Staging", debug-signed) reads the repository variables `CARMEN_ANDROID_SUPABASE_URL` / `CARMEN_ANDROID_SUPABASE_KEY` (Staging URL and publishable key; the **Carmen Android** workflow fails without them, and the **Extension** workflow reads the same two for the Chrome extension's Staging build) and opens the Staging alias as its Command Center. **Production** (`co.il.aios.carmen`, "לילו") takes the Production URL (the custom domain, § Public API address) and publishable key from the tracked `.env` and opens `https://aios.co.il`. It hands its web session to the Command Center under the key supabase-js derives from that URL, so the URL must equal Vercel Production's `VITE_SUPABASE_URL`. **Zumi** (`co.il.aios.zumi`, "זומי") is the Production app under that character's name, icon and picture only.
- Google sign-in returns through `carmen-aios-staging://auth/**` (base `[auth]` redirect list in `supabase/config.toml`, used by `develop`) and `carmen-aios://auth/**` (`[remotes.production.auth]`, applied on merge to `main`); Zumi uses the second with its own paths (`/zumi-app`, `/zumi-web`).
- The Production and Zumi APKs are built only from `main`, signed with the release key from the secrets `CARMEN_RELEASE_KEYSTORE_BASE64`, `CARMEN_RELEASE_STORE_PASSWORD`, `CARMEN_RELEASE_KEY_ALIAS` and `CARMEN_RELEASE_KEY_PASSWORD`; without them the build fails instead of shipping a debug-signed app. Keep a copy of the keystore outside GitHub: a new key cannot update an installed app.

## Report loading

Lazy snapshot renderers keep full report/export code out of the client-card entry path. Rollup derives shared chunks from imports to avoid chart/export entry cycles. Table and combined reports share per-table/date query entries; explicit refresh invalidates those entries and failed requests are not cached as empty successful reports. Empty permission-related lists revalidate on mount, and shared-agency access still uses `fetchAccessibleDashboards`.

## Maintenance and evidence

Workflow files define automation triggers; this document defines the environment model and operational constraints. Confirm external service state separately before claiming a deployment or data sync is healthy.

- Check `.github/workflows/check-develop-has-main.yml` and `sync-staging-data.yml` for current triggers and path filters.

## Database and edge-function deploys

Supabase Branching deploys and GitHub config: `docs/agents/db-deploys.md`.
