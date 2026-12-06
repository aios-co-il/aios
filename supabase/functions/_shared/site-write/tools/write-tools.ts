/**
 * The site tools that save a draft: section edits, the theme and academy posts. Each reads the
 * current content, refuses when it moved past `expected_version`, applies the change and saves it
 * through saveDraft, which validates it. Nothing here publishes.
 */
import type { DocumentKind } from "../editor.ts";
import { SiteWriteError } from "../editor.ts";
import {
  addSection,
  hideSection,
  mergeDeep,
  moveSection,
  updateSection,
} from "../content-ops.ts";
import { count, object, optionalText, pathOf, slug, text } from "./args.ts";
import type { ToolCall } from "./context.ts";
import type { SiteToolStore } from "./store.ts";
import { SINGLETON_SLUG } from "./store.ts";

/** Reads, changes and saves one document; returns what the model reports back. */
export async function edit(
  store: SiteToolStore,
  args: Record<string, unknown>,
  target: { kind: DocumentKind; slug: string },
  change: (content: unknown) => unknown,
): Promise<Record<string, unknown>> {
  const expected = count(args, "expected_version");
  const current = await store.read(target.kind, target.slug);
  if (current.version !== expected) {
    throw new SiteWriteError(
      "conflict",
      `${target.kind} "${target.slug}" is at version ${current.version}; read it again`,
    );
  }
  const saved = await store.save(
    target.kind,
    target.slug,
    change(current.content),
    expected,
  );
  return {
    saved: true,
    kind: saved.kind,
    slug: saved.slug,
    version: saved.version,
    published: false,
    path: pathOf(saved.kind, saved.slug),
    next: "Draft saved. Show it with site_preview_link; it goes live only after site_publish is approved.",
  };
}

function existingPage(content: unknown, pageSlug: string): unknown {
  if (content === undefined) {
    throw new SiteWriteError("not_found", `no page "${pageSlug}"`);
  }
  return content;
}

function page(args: Record<string, unknown>) {
  return { kind: "page" as const, slug: slug(args, "page") };
}

async function updateSectionTool({ args, store }: ToolCall): Promise<unknown> {
  const target = page(args);
  return edit(store, args, target, (content) =>
    updateSection(
      existingPage(content, target.slug),
      text(args, "section_id"),
      object(args, "props"),
    ),
  );
}

async function hideSectionTool({ args, store }: ToolCall): Promise<unknown> {
  const target = page(args);
  return edit(store, args, target, (content) =>
    hideSection(
      existingPage(content, target.slug),
      text(args, "section_id"),
      args.hidden !== false,
    ),
  );
}

async function moveSectionTool({ args, store }: ToolCall): Promise<unknown> {
  const target = page(args);
  return edit(store, args, target, (content) =>
    moveSection(
      existingPage(content, target.slug),
      text(args, "section_id"),
      count(args, "to_index"),
    ),
  );
}

async function addSectionTool({ args, store }: ToolCall): Promise<unknown> {
  const target = page(args);
  let id = "";
  const result = await edit(store, args, target, (content) => {
    const added = addSection(
      existingPage(content, target.slug),
      {
        type: text(args, "section_type"),
        props: object(args, "props"),
        id: optionalText(args, "section_id"),
      },
      optionalText(args, "after_section_id"),
    );
    id = added.id;
    return added.page;
  });
  return { ...result, section_id: id };
}

async function updateThemeTool({ args, store }: ToolCall): Promise<unknown> {
  return edit(store, args, { kind: "theme", slug: SINGLETON_SLUG }, (content) =>
    mergeDeep(content, object(args, "changes")),
  );
}

async function uploadFromUrlTool({ args, store }: ToolCall): Promise<unknown> {
  const url = text(args, "url");
  if (!url.startsWith("https://")) {
    throw new SiteWriteError("invalid", "url must start with https://");
  }
  const uploaded = await store.uploadFromUrl(
    url,
    optionalText(args, "alt") ?? "",
  );
  return {
    ...uploaded,
    use_as: `Put "${uploaded.file}" in an image or video field.`,
  };
}

export const SITE_WRITE_HANDLERS = {
  site_update_section: updateSectionTool,
  site_add_section: addSectionTool,
  site_move_section: moveSectionTool,
  site_hide_section: hideSectionTool,
  site_update_theme: updateThemeTool,
  site_upload_media_from_url: uploadFromUrlTool,
};
