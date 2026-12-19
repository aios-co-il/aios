# Plan: editing the site without code (Site CMS)

**Goal:** let anyone with permission change the AIOS marketing site — text, images, colors, fonts, sizes, section order, academy posts — from an editing screen or by asking Claude/Carmen, without going through code, `develop`, and a deploy. The prototype is aios.co.il; later the same engine also serves the landing pages.

**For the agent implementing this:** before the first edit, before each push, and when reviewing code, read the work standard, `CODING_STANDARDS.md`, in full and apply it. Also read `docs/agents/development.md`, `docs/agents/db-deploys.md` and `docs/ENVIRONMENTS.md` (the Landing pages section) before you start. For work in `aios-co-il/landing-pages`, read that repo's `AGENTS.md`.

---

## 1. Decisions

Decided by David on 2026-12-05:

| #   | Decision                               | Outcome                                                                                                                                                                                                         |
| --- | -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 5   | Where does the marketing site live?    | Outside the app: a separate Next.js app in `aios-co-il/landing-pages`, in its own folder and Vercel project, like `magazines/`. The database, the editing screen and the Claude/Carmen tools stay in this repo. |
| 6   | Which project answers on `aios.co.il`? | The app stays on `aios.co.il` and rewrites the marketing paths to the site project. No address changes, and sign-in stays on the same domain. Moving the app to `app.aios.co.il` is not part of this plan.      |

Still open, with the recommendation:

| #   | Decision                                                                         | Recommendation                                                                                                                                                                                                                                               |
| --- | -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | Can Claude/Carmen **publish** directly, or only save a draft?                    | Draft only. Publishing is one click by a person in the editing screen, or approval of a Carmen card.                                                                                                                                                         |
| 2   | Who can edit the site?                                                           | A new permission, `site_editor`, inside the AIOS tenant. David and anyone he grants it to.                                                                                                                                                                   |
| 3   | Edits are made on Production (content = data, like leads), not through `develop` | Yes. This is the point of the feature. The schema still arrives by migration, so it passes through Staging first.                                                                                                                                            |
| 4   | How much freedom?                                                                | Sections from a fixed library: editing every field, changing order, hiding, duplicating, and editing the theme. A **new type** of section is still code (Claude opens a PR). A free-form drag-and-drop builder would break the design and is much more work. |

---

## 2. Current state (what is in the code)

- **Marketing pages:** `src/routes/marketingRoutes.tsx` serves `/`, `/testimonials`, `/academy`, `/academy/:slug` and `/white-label` from the app's SPA. Sections are in `src/components/Landing/*`; the text is hard-coded in TS files (`landingContent.ts`, `systemModules.ts`, `testimonials.ts`, `whiteLabelContent.ts`, `academyLessons.ts`) and inside the components. Media is in `public/landing/` and `public/academy/`.
- **What the pages take from the app:** `Button`, `cn`, `AiosLogo`, and the Supabase session check in `useSignedInRedirect`, which sends a signed-in visitor to their app home. Nothing else, so the port is light.
- **SEO today:** the SPA serves one static title and description from `index.html` for every marketing page. Only the legal pages are pre-rendered (`vite-plugins/prerenderLegalPages.ts`); they stay in the app.
- **Theme:** Tailwind already runs on CSS variables (`hsl(var(--primary))`, `--radius` and others in `src/index.css`), and the homepage is "Styled only with theme tokens". Heebo is hard-coded in `tailwind.config.ts`.
- **Landing-pages repo:** Next.js 16, React 19 and Zod 4. `magazines/` is a second app in that repo with its own Vercel project; it reads its articles from the AIOS `publishing-feed` edge function and caches them for 60 seconds (`magazines/src/lib/feed.ts`). The site follows that pattern. Client landing pages are static page folders in git; Carmen writes them through the Workshop (`_shared/workshop/landing/`) and publishes through a PR.
- **Claude → AIOS:** `carmen-tools-mcp` exposes Carmen's tools as an MCP server for coding agents. It runs each tool with the service role as a configured user, so a tool call carries no user JWT.
- **Approvals:** `agent_approval_queue` + `carmen-approval-execute` already exist; use them for publish approval cards.
- **Zod cannot be one file for all three readers:** edge code imports it as `npm:zod@3`, the app as `zod`, and landing-pages runs Zod 4. The section schemas are therefore plain data with their own small checker (3.2).

---

## 3. Architecture

### 3.1 What lives where

- **This repo (`aios`):** the content tables and RPCs, the `site-editor` and `site-feed` edge functions, the section schemas and defaults, the `/site-editor` screen, and the Claude/Carmen tools.
- **`aios-co-il/landing-pages`, folder `site/`:** a Next.js app with its own Vercel project (Root Directory `site`). It holds the section components and the theme, and renders the published content on the server. It shares no code, config or build with the client landing pages or the magazines.
- **Order between the repos:** a schema change merges and releases here first; the site follows. A new field carries a default, so the site that has not caught up still renders.

### 3.2 Content model

- **Site**: one row per site. The AIOS marketing site is the first; later a client's landing site is another.
- **Document**: one unit of content with a draft and a published version. Kinds:
  - `page`: a page = an ordered list of sections `{ id, type, hidden, props }`.
  - `post`: a post or academy lesson (title, slug, category, summary, cover image, video, Markdown body, optional full video transcript, SEO title/description).
  - `theme`: design tokens (colors, fonts, type scale, radius, spacing).
  - `chrome`: header and footer (links, buttons, the "דברו עם MiniMe" text).
- **Section schemas as a tree of fields**, one per section type (`hero`, `pageHero`, `lines`, `columns`, `system`, `video`, `founder`, `banner`, `faq`, `closing`, `testimonials`, `lessonList`), with the **defaults** (today's content) beside them, in `supabase/functions/_shared/site/`. A field names its kind (text, image, link, list …), its label and its limits; the folder imports nothing from outside itself, so the edge functions, the app and the site app read the same files. The tree serves:
  1. validation on write (edge),
  2. generating the editing form in the UI (fields by type: short text, long text, image, video, link, list),
  3. describing the structure to Claude (`site_get_schema`),
  4. validation on read and the fallback content in the site app.
- **One source:** the schemas and defaults are written here. The site app holds a generated copy that nobody edits by hand, and a check there fails when the copy differs from the source. The landing-pages CI cannot read this repo; it does reach AIOS over HTTP, so `site-feed` returns a hash of the schemas for that check.
- **Schema changes:** a new field has a default. A change that breaks stored content ships a migration that converts every stored `draft` and `published`.
- **Allowed values only:** no raw HTML. Links are https or internal paths only. Images and videos only from the `site-media` bucket (or files shipped with the site app). Colors as hex/HSL by regex. Sizes inside a clamped range. Fonts from a list of Google fonts with Hebrew support (Heebo, Assistant, Rubik, Noto Sans Hebrew, Frank Ruhl Libre, Secular One, Varela Round). This also blocks CSS/XSS injection.

### 3.3 Database (one migration, per `docs/agents/db-deploys.md`)

- `site_sites`: `id, tenant_id, key`, `unique (tenant_id, key)`. The site app holds its site id in an env var, as a magazine holds its `publishing_sites` id.
- `site_documents`: `id, tenant_id, site_id, kind, slug, draft jsonb, published jsonb, version int, published_at, published_by, updated_at, updated_by`, `unique (tenant_id, site_id, kind, slug)`.
- `site_document_revisions`: `document_id, version, content jsonb, action ('save'|'publish'|'rollback'), actor_id, actor_kind ('user'|'claude'|'carmen'), created_at`. Full history and rollback.
- `site_media` + a storage bucket `site-media`: `path, kind (image|video), alt, width, height, uploaded_by`. The bucket is public, because every file in it appears on a public page. That is an exception to work-standard rule 12 (private buckets); the phase that adds the bucket adds the exception to `CODING_STANDARDS.md`.
- **No seed.** A site with no document renders the defaults; the document is created on the first save. The initial content has one home, the defaults.
- **Access:**
  - No direct read or write on the tables for `anon` or `authenticated`.
  - Write RPCs take the actor explicitly, and only the service role may execute them (`REVOKE ALL … FROM PUBLIC, anon, authenticated`, per `.claude/rules/migrations.md`):
    - `site_save_draft(doc_id, content, expected_version, actor_id, actor_kind)`: optimistic locking, so two editors do not overwrite each other.
    - `site_publish(doc_id, actor_id, actor_kind)`
    - `site_rollback(doc_id, version, actor_id, actor_kind)`
  - `user_can_edit_site(user_id, tenant_id)` answers whether a user holds `site_editor`.
- SQL tests (`supabase/tests/`) for permissions: `anon` and `authenticated` cannot execute a write RPC or read a draft; `user_can_edit_site` is false for an outside user and for an editor of another tenant. Add the persona class to `scripts/permission-personas.config.json`.

### 3.4 Write path: one shared module

- `supabase/functions/_shared/site/` holds the only code that writes content. For every write it resolves the actor, checks `user_can_edit_site`, validates with the section schemas, then calls the RPC with the service role, filtered by the actor's tenant.
- Because only this module can reach the write RPCs, no caller can save content that skipped validation, and the editing screen and the tools pass the same permission check.
- The edge function `site-editor` serves the editing screen; the actor is the user of the request's JWT. Actions:
  - `get` (draft + published + schema; the defaults when no document exists)
  - `save_draft` (a whole document, or a JSON Patch on a field)
  - `publish`
  - `rollback`
  - `upload_media`: from a file or from a URL. A URL must be https and resolve to a public address; the server checks type and size before storing.
  - `preview_link`: a link to the site that carries a short-lived signed token for the draft.
- The Claude/Carmen tools (3.9) call the same module; the actor is the user the tool runs as.

### 3.5 Read path: the site app

- The edge function `site-feed` is public and returns the published documents of one site by its id, plus the schema hash. With a valid preview token it returns the drafts instead.
- The site's server components fetch `site-feed` with `next: { revalidate: 60 }`, as `magazines/src/lib/feed.ts` does. A published change appears within about a minute, with no build and no deploy.
- **Validation on read, per section:** a section that fails its schema renders from its default and logs an error; an unknown section type is skipped and logged. One bad section never breaks the page.
- **When AIOS is unreachable:** Next keeps serving the last page it rendered. With nothing cached, the page renders from the defaults and logs the failure.
- **SEO and sharing:** each page and post sets its title, description and Open Graph tags from the content (`generateMetadata`), so a shared link shows the right title and image.
- **Draft preview:** a request with a preview token reads the drafts uncached and is marked `noindex`.

### 3.6 Domain and routing

- The app's `vercel.json` gains rewrites, ahead of the SPA fallback, that send `/`, `/testimonials`, `/white-label`, `/academy` and `/academy/:slug` to the site project. A `has` host condition picks the destination, so `aios.co.il` reaches the site that reads AIOS Production and `staging.aios.co.il` reaches one that reads AIOS Staging.
- The site project gets its own host under `aios.co.il`, attached to it explicitly; explicit hosts take precedence over the `*.aios.co.il` wildcard of the landing pages. The site's assets load from that host (`assetPrefix`), so the app rewrites pages only.
- **Staging:** the landing-pages repo has only `main`. The cutover phase decides how the Staging host gets a site that reads AIOS Staging (a host switch inside the site app, or a Vercel custom environment) and records it in `docs/ENVIRONMENTS.md`.
- **Signed-in visitors:** under the rewrite the site is on the app's origin, so a small script on the site finds the Supabase session and sends the visitor to an app route that resolves their home (`resolveAppHomePath`). Links to sign-in are plain links to `/auth`.
- The legal pages, `robots.txt` and everything else stay with the app.

### 3.7 Theme

- The `theme` document → CSS variables set on the site's root:
  - colors: `--primary`, `--background`, `--foreground`, `--accent` …
  - `--site-font-heading` and `--site-font-body`
  - type scale `--site-h1…--site-body`
  - `--radius`
- The site declares every font on the allowed list with `next/font`; the theme picks which variable is active.
- The section components use classes tied to the variables (for example `text-site-h1` and `font-site-heading`) instead of fixed sizes and fonts.

### 3.8 Editing screen, `/site-editor` (inside the app, behind the `site_editor` permission)

- **On the left:** a live preview (iframe of the site through `preview_link`) with a desktop/mobile toggle. The site allows the app's origins to frame it.
- **Click to edit:** each section is wrapped in `EditableSection`; in preview mode, clicking sends `postMessage` with the section id and field path, and the side panel jumps to that field. Both sides accept messages only from an allowlist of origins. Plain text fields are edited inline (contentEditable) right in the preview.
- **On the right, tabs:**
  - **Pages:** list of sections; drag to reorder, hide/show, duplicate, delete; a form generated from the schema.
  - **Posts:** academy list; new post or edit; Markdown editor with preview; category; cover image; video.
  - **Design:** color pickers, font choice, sliders for sizes and radius; immediate preview.
  - **Media:** upload, gallery, alt text.
  - **History:** versions by who and when (including "Claude"/"Carmen"); rollback with one click.
- **Publish:** a button showing a summary of what changed since the last publish; auto-save of the draft.
- Everything through React Query and `supabase.functions.invoke`. Each section of the screen is its own file under `src/components/SiteEditor/`.

### 3.9 Control through Claude and Carmen

New tools in Carmen's registry (they automatically appear in `carmen-tools-mcp` for Claude, and in Carmen's chat). They call the shared module of 3.4 as the user the tool runs as, with `actor_kind` set accordingly:

- `site_list_documents`, `site_get_document`, `site_get_schema`
- `site_update_section`: update fields in a section (JSON Patch + `expected_version`)
- `site_add_section` / `site_move_section` / `site_hide_section`
- `site_update_theme`
- `site_create_post` / `site_update_post`
- `site_upload_media_from_url`, or from a file Carmen created
- `site_preview_link`: a draft link to show David
- `site_publish`: per decision 1, opens an approval card in `agent_approval_queue`, and `carmen-approval-execute` publishes after a click.

Example of the result: "Claude, change the main headline to X, make the green darker, and add an academy post on topic Y with this image" → a draft + a preview link → David approves → live, with no deploy.

### 3.10 Landing pages (after the prototype)

- The same engine with another `site_sites` row. The section schema is unified with `landing-pages/src/lib/content.ts`.
- **Recommendation:** client landing pages stay static in git (speed, a custom domain per client). The CMS is the editing source, and "publish" runs the existing path, `workshop_build_landing_page` → Vercel preview → `workshop_publish_landing_page`. The repo already merges a change to a single page folder automatically, so in practice there is no human in the code.
- The Workshop copywriter (`workshop_save_landing_copy/style`) writes into the same documents instead of its own payload.

### 3.9 Drawer: one global page builder (not scheduled)

David, 2026-12-06: editing should not be limited to the marketing site's fixed pages. Any page built later, such as a new landing page, should be editable section by section from the same screen, with no per-page work.

- One section library for every page: the marketing site and the landing pages render the same section types from one schema, so a section Carmen or the Workshop builds is editable the moment it exists.
- Pages are documents, not routes in code: creating a page (from a template, by Carmen, or empty) adds a document with its sections; the editing screen lists every page of every site the org owns.
- Adding, moving, hiding and duplicating sections, and new sections from the library, work the same on any page. The Claude/Carmen `site_*` tools already add, move and hide sections per document; duplicating is only in the editing screen today, so the builder adds it as a tool.
- Builds on 3.8: the landing-pages schema and this one become one source before this starts.
- Not built now; plan it as its own phase set when David schedules it.

---

## 4. Phases (a separate PR for each)

PRs in this repo target `develop`. PRs in `landing-pages` target `main`; they touch shared code, so a person merges them.

1. **`aios` — schemas and defaults (no behaviour change):**
   - Field schemas for every section of the five marketing paths, plus `post`, `theme` and `chrome`.
   - Defaults built from the current content.
   - Test: the defaults pass the schemas, and their text equals what the five live pages show.
2. **`landing-pages` — the `site/` app:**
   - Its own Vercel project.
   - The five paths render from the copied schemas and defaults, with titles and Open Graph tags.
   - The check that the copy matches the source.
   - A Site section in that repo's `AGENTS.md`.
   - Check: on the site's Preview, each page matches the live one. Nothing points at it yet.
3. **`aios` — cutover:**
   - Rewrites in `vercel.json`, and the signed-in redirect.
   - The Staging arrangement of 3.6, recorded in `docs/ENVIRONMENTS.md`.
   - The SPA marketing pages, their content files and `public/landing/` and `public/academy/` are removed.
   - Check on Staging before the release: the five paths, sign-in, and a signed-in visit to `/`.
4. **`aios` — database and `site-feed`:**
   - Migration of tables, RPCs and bucket.
   - SQL permission tests.
   - `site-feed` for published content.
5. **`landing-pages` — read path:**
   - The feed with a 60-second cache, validation on read, and the fallbacks of 3.5.
   - Check on Staging: changing `published` in SQL on Staging changes the page with no deploy.
6. **`aios` — the `site-editor` function:** the shared write module, every action, the preview token in `site-feed`, and tests for permission, validation and version conflict.
7. **`landing-pages` — theme and draft preview:**
   - `theme` document → CSS variables, the fonts, and the type-scale classes.
   - Preview-token requests render drafts.
8. **`aios` — editing screen:** pages tab, publish with its change summary, history and rollback, live preview.
9. **`aios` — editing screen:** design and media tabs.
10. **`aios` — Claude and Carmen tools:** the tools in 3.9, publish approval card, tests for every tool (permission, validation, version conflict).
11. **Click to edit:** inline editing in the preview (`EditableSection` + `postMessage`), one PR in each repo.
12. **Posts:** `post` documents, the posts tab, and `/academy` reading from the CMS.
13. **(Later) Landing pages:** per 3.10.

**The prototype = phases 1–10.** Phases 1–3 already separate the site from the app and fix sharing previews, before any CMS work. Phases 11 and 12 can come right after.

## 5. Acceptance criteria for the prototype

- David changes a headline, an image, a primary color and a font in the editing screen, sees it in a draft preview on mobile, clicks publish, and within about a minute aios.co.il shows the change with no deploy.
- Claude through `carmen-tools-mcp` changes a section text and returns a preview link. Nothing goes live without approval.
- Rollback to a previous version works from the history.
- A user without `site_editor`, or anon, cannot write or read a draft (SQL tests + personas).
- If AIOS is down, the site still comes up, from its last rendered page or from the defaults.
- Every address that works today still works: the five marketing paths on `aios.co.il`, sign-in, and a signed-in visitor to `/` landing in the app.
- A link to a marketing page shared in WhatsApp shows that page's title and image.
- Here: `pnpm typecheck`, `test:guards`, `format:check`, `test`, `build`, and deno tests are green. In `landing-pages`: `pnpm verify` and the site app's own checks are green.

## 6. Risks and how to handle them

- **A stale page through the rewrite:** the app's project may cache the site's response on top of the site's own 60 seconds. Phase 3 measures a content change end to end on Staging and sets cache headers so the total stays near a minute.
- **A signed-in visitor sees the homepage for a moment** before the redirect. The session check runs before the page paints.
- **The two repos drift:** the schema hash check (3.2), and the order "this repo first" (3.1).
- **A broken design from an invalid value:** a strict schema, a list of allowed fonts, limited ranges, validation on read, and a draft preview before publishing.
- **Two editors at once:** `expected_version` → a clear conflict message instead of silently overwriting.
- **Linear is at its issue limit:** PRs will go out with `AIO-TBD` until there is room. Open an issue per phase when possible.
