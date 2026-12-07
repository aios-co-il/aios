# Plan: editing the site without code (Site CMS)

**Goal:** let anyone with permission change the AIOS marketing site — text, images, colors, fonts, sizes, section order, academy posts — from an editing screen or by asking Claude/Carmen, without going through code, `develop`, and a deploy. The prototype is aios.co.il; later the same engine also serves the landing pages.

**For the agent implementing this:** before the first edit, before each push, and when reviewing code, read the work standard, `CODING_STANDARDS.md`, in full and apply it. Also read `docs/agents/development.md`, `docs/agents/db-deploys.md` and `docs/ENVIRONMENTS.md` (the Landing pages section) before you start.

---

## 1. Decisions for David before implementation

| #   | Decision                                                                         | Recommendation                                                                                                                                                                                                                                               |
| --- | -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | Can Claude/Carmen **publish** directly, or only save a draft?                    | Draft only. Publishing is one click by a person in the editing screen, or approval of a Carmen card.                                                                                                                                                         |
| 2   | Who can edit the site?                                                           | A new permission, `site_editor`, inside the AIOS tenant. David and anyone he grants it to.                                                                                                                                                                   |
| 3   | Edits are made on Production (content = data, like leads), not through `develop` | Yes. This is the point of the feature. The schema and initial content still arrive by migration, so they pass through Staging first.                                                                                                                         |
| 4   | How much freedom?                                                                | Sections from a fixed library: editing every field, changing order, hiding, duplicating, and editing the theme. A **new type** of section is still code (Claude opens a PR). A free-form drag-and-drop builder would break the design and is much more work. |

---

## 2. Current state (what I found in the code)

- **Homepage:** `src/pages/Landing.tsx` assembles sections from `src/components/Landing/*`. The text is hard-coded in TS files (`landingContent.ts`, `systemModules.ts`, `testimonials.ts`, `whiteLabelContent.ts`) and inside the components. Media is in `public/landing/`.
- **Academy:** PR #1606 (still open) adds `/academy` and `/academy/:slug`, with the lessons hard-coded in `academyLessons.ts` and media in `public/academy/`.
- **Theme:** Tailwind already runs on CSS variables (`hsl(var(--primary))`, `--radius` and others in `src/index.css`), and the homepage is "Styled only with theme tokens". That is a good starting point: changing colors at runtime is just overriding variables.
- **Fonts:** Heebo is hard-coded in `tailwind.config.ts`.
- **Landing pages:** a separate repo, `aios-co-il/landing-pages`, as static pages in git. Carmen already writes copy and style for them through the Workshop (`_shared/workshop/landing/`, `workshop_save_landing_copy` / `workshop_save_landing_style`), and publishes through a PR. The section schema is in that repo (`src/lib/content.ts`).
- **Claude → AIOS:** `carmen-tools-mcp` exposes Carmen's tools as an MCP server for coding agents. A tool added to Carmen's registry is available to both Claude and Carmen at once.
- **Approvals:** `agent_approval_queue` + `carmen-approval-execute` already exist; use them for publish approval cards.
- **Sharing code between src and edge:** there is precedent for importing from `supabase/functions/_shared` into `src` (for example `src/components/shared/assistantVoice.ts`). The content schemas sit in one place and serve both sides.

---

## 3. Architecture

### 3.1 Content model

- **Document**: one unit of content with a draft and a published version. Kinds:
  - `page`: a page = an ordered list of sections `{ id, type, hidden, props }`.
  - `post`: a post or academy lesson (title, slug, category, summary, cover image, video, Markdown body, optional full video transcript, SEO title/description).
  - `theme`: design tokens (colors, fonts, type scale, radius, spacing).
  - `chrome`: header and footer (links, buttons, the "דברו עם MiniMe" text).
- **Section schemas in Zod**, one per section type (`hero`, `problem`, `steps`, `system`, `testimonials`, `faq`, `founder`, `video`, `closing` …), in `supabase/functions/_shared/site/schema/`. The same schema serves:
  1. validation on write (edge),
  2. generating the editing form in the UI (fields by type: short text, long text, image, video, link, list),
  3. describing the structure to Claude (`site_get_schema`).
- **Allowed values only:** no raw HTML. Links are https or internal paths only. Images and videos only from the `site-media` bucket (or existing paths in `public/`). Colors as hex/HSL by regex. Sizes inside a clamped range. Fonts from a list of Google fonts with Hebrew support (Heebo, Assistant, Rubik, Noto Sans Hebrew, Frank Ruhl Libre, Secular One, Varela Round). This also blocks CSS/XSS injection.

### 3.2 Database (one migration, per `docs/agents/db-deploys.md`)

- `site_documents`: `id, tenant_id, site_key ('aios'; later a landing site id), kind, slug, draft jsonb, published jsonb, version int, published_at, published_by, updated_at, updated_by`, `unique (tenant_id, site_key, kind, slug)`.
- `site_document_revisions`: `document_id, version, content jsonb, action ('save'|'publish'|'rollback'), actor_id, actor_kind ('user'|'claude'|'carmen'), created_at`. Full history and rollback.
- `site_media` + a public storage bucket `site-media`: `path, kind (image|video), alt, width, height, uploaded_by`.
- **Access:**
  - Public reading only through `site_get_published(site_key)` (security definer, returns only `published` of the AIOS site), granted to `anon`.
  - No direct write to the tables. Writes only through RPCs that check `user_can_edit_site(tenant)` (the `site_editor` permission):
    - `site_save_draft(doc_id, content, expected_version)`: optimistic locking, so two editors do not overwrite each other.
    - `site_publish(doc_id)`
    - `site_rollback(doc_id, version)`
- **Initial content** (seed) in the same migration: the current homepage content exactly as it is today, so on day one nothing changes visually.
- SQL tests (`supabase/tests/`) for permissions: anon sees only published; an outside user cannot write; an editor in another tenant cannot write. Add the persona class to `scripts/permission-personas.config.json`.

### 3.3 Write path: one edge function, `site-editor`

- Actions:
  - `get` (draft + published + schema)
  - `save_draft` (a whole document, or a JSON Patch on a field)
  - `publish`
  - `rollback`
  - `upload_media`: from a file, or from a URL that Claude provides; a server-side check of type and size.
  - `preview_link`
- Validates with the Zod schemas, then calls the RPCs with the user's JWT (`userClient`, not a service role).
- The editing screen, Claude and Carmen all go through it. One write path, one validation.

### 3.4 Read path (the public site)

- `useSiteContent(siteKey)` (React Query) fetches the published snapshot of the whole site in one request, through `site_get_published`.
- **Fallback:** the current content in the TS files becomes `defaults` that are compiled in. If the request fails or takes longer than ~800ms, the page renders from them. The last snapshot is also kept in `localStorage` for returning visitors, so there is no flash of text.
- `?preview=draft` for a logged-in editor renders the draft instead of what is published (through `site-editor get`).
- **Section components get props** instead of importing text: `<HeroSection content={…} />`. Landing.tsx renders the list of sections from the document by `type` → component (registry).
- SEO: titles and descriptions come from the content (`usePageTitle` + meta). `index.html` keeps a static default. Pre-rendering (SSR or prerender) is outside the prototype; noted as a follow-up.

### 3.5 Theme

- The `theme` document → CSS variables set on the `PublicPage` root (only on marketing pages, not inside the app):
  - colors: `--primary`, `--background`, `--foreground`, `--accent` …
  - `--site-font-heading` and `--site-font-body`
  - type scale `--site-h1…--site-body`
  - `--radius`
- Fonts load dynamically from the allowed list.
- The Landing components move from fixed Tailwind sizes and fonts to classes tied to the variables (for example `text-site-h1` and `font-site-heading`, defined in `tailwind.config.ts`).

### 3.6 Editing screen, `/site-editor` (inside the app, behind the `site_editor` permission)

- **On the left:** a live preview (iframe of the public site in `?preview=draft`) with a desktop/mobile toggle.
- **Click to edit:** each section is wrapped in `EditableSection`; in preview mode, clicking sends `postMessage` with the section id and field path, and the side panel jumps to that field. Plain text fields are edited inline (contentEditable) right in the preview.
- **On the right, tabs:**
  - **Pages:** list of sections; drag to reorder, hide/show, duplicate, delete; a form generated from the schema.
  - **Posts:** academy list; new post or edit; Markdown editor with preview; category; cover image; video.
  - **Design:** color pickers, font choice, sliders for sizes and radius; immediate preview.
  - **Media:** upload, gallery, alt text.
  - **History:** versions by who and when (including "Claude"/"Carmen"); rollback with one click.
- **Publish:** a button showing a summary of what changed since the last publish; auto-save of the draft.
- Everything through React Query and `supabase.functions.invoke`. Each section of the screen is its own file under `src/components/SiteEditor/`.

### 3.7 Control through Claude and Carmen

New tools in Carmen's registry (they automatically appear in `carmen-tools-mcp` for Claude, and in Carmen's chat). They go through the shared module of `site-editor`, in the name of the calling user, with `actor_kind` set accordingly:

- `site_list_documents`, `site_get_document`, `site_get_schema`
- `site_update_section`: update fields in a section (JSON Patch + `expected_version`)
- `site_add_section` / `site_move_section` / `site_hide_section`
- `site_update_theme`
- `site_create_post` / `site_update_post`
- `site_upload_media_from_url`, or from a file Carmen created
- `site_preview_link`: a draft link to show David
- `site_publish`: per decision 1, opens an approval card in `agent_approval_queue`, and `carmen-approval-execute` publishes after a click.

Example of the result: "Claude, change the main headline to X, make the green darker, and add an academy post on topic Y with this image" → a draft + a preview link → David approves → live, with no deploy.

### 3.8 Landing pages (after the prototype)

- The same engine with `site_key` = the landing site. The section schema is unified with `landing-pages/src/lib/content.ts`; that repo's schema becomes the source, or is copied into `_shared/site/schema/landing/`.
- **Recommendation:** landing pages stay static in git (speed, SEO, a custom domain per client). The CMS is the editing source, and "publish" runs the existing path, `workshop_build_landing_page` → Vercel preview → `workshop_publish_landing_page`. The repo already merges a change to a single page folder automatically, so in practice there is no human in the code.
- The Workshop copywriter (`workshop_save_landing_copy/style`) writes into the same documents instead of its own payload.

### 3.9 Drawer: one global page builder (not scheduled)

David, 2026-12-06: editing should not be limited to the marketing site's fixed pages. Any page built later, such as a new landing page, should be editable section by section from the same screen, with no per-page work.

- One section library for every page: the marketing site and the landing pages render the same section types from one schema, so a section Carmen or the Workshop builds is editable the moment it exists.
- Pages are documents, not routes in code: creating a page (from a template, by Carmen, or empty) adds a document with its sections; the editing screen lists every page of every site the org owns.
- Adding, moving, hiding and duplicating sections, and new sections from the library, work the same on any page. The Claude/Carmen `site_*` tools already add, move and hide sections per document; duplicating is only in the editing screen today, so the builder adds it as a tool.
- Builds on 3.8: the landing-pages schema and this one become one source before this starts.
- Not built now; plan it as its own phase set when David schedules it.

---

## 4. Phases (a separate PR for each, to `develop`)

Each PR is small enough for review, with no visual change until the editing phase.

1. **Extracting the content into schemas (no behaviour change):**
   - Zod schemas for every homepage section.
   - The current content moves into `defaults`.
   - The components get props, and `Landing.tsx` renders from a list of sections.
   - Test: rendering from `defaults` is identical to before (snapshot of the text).
2. **Database + read path:**
   - Migration of tables, RPCs and bucket.
   - Seed from `defaults`.
   - SQL permission tests.
   - `useSiteContent` with fallback.
   - Check on Staging: changing `published` in SQL on Staging changes the page with no deploy.
3. **Theme:**
   - `theme` document → CSS variables.
   - The Landing components use type-scale and font tokens.
   - Dynamic loading of fonts.
4. **`site-editor` function + editing screen:**
   - Tabs for pages, design, media, history.
   - Publish and rollback.
   - Draft preview.
5. **Click to edit:** inline editing in the preview (`EditableSection` + `postMessage`).
6. **Posts/academy (after #1606 merges):** `post` documents; `/academy` reads from the CMS; the lessons from `academyLessons.ts` move into the seed.
7. **Claude and Carmen tools:** the tools in 3.7, publish approval card, tests for every tool (permission, validation, version conflict).
8. **(Later) Landing pages:** per 3.8.

**The prototype = phases 1–4 + 7 on the homepage.** Phase 5 and 6 can come right after.

## 5. Acceptance criteria for the prototype

- David changes a headline, an image, a primary color and a font in the editing screen, sees it in a draft preview on mobile, clicks publish, and within under a minute aios.co.il shows the change with no deploy.
- Claude through `carmen-tools-mcp` changes a section text and returns a preview link. Nothing goes live without approval.
- Rollback to a previous version works from the history.
- A user without `site_editor`, or anon, cannot write (SQL tests + personas).
- If the content API is down, the site still comes up from `defaults`.
- `pnpm typecheck`, `test:guards`, `format:check`, `test`, `build`, and deno tests are green.

## 6. Risks and how to handle them

- **Flash or slowness on first load:** a short timeout + `defaults` + `localStorage` cache.
- **A broken design from an invalid value:** a strict schema, a list of allowed fonts, limited ranges, and a draft preview before publishing.
- **Two editors at once:** `expected_version` → a clear conflict message instead of silently overwriting.
- **SEO on posts:** Google renders JS. If needed, pre-rendering comes later.
- **Linear is at its issue limit:** PRs will go out with `AIO-TBD` until there is room. Open an issue per phase when possible.
