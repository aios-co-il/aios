/** The site tools that only read: what exists, one document, the schema, a preview link. */
import { SITE_DEFAULTS } from "../../site/defaults/index.ts";
import {
  chromeField,
  pageField,
  postField,
  themeField,
} from "../../site/documents.ts";
import { sectionField } from "../../site/section-types.ts";
import { SiteWriteError } from "../editor.ts";
import { kind, optionalText, slug, text } from "./args.ts";
import { previewUrl, type ToolCall } from "./context.ts";
import { SINGLETON_SLUG } from "./store.ts";

const SCHEMAS = {
  page: pageField,
  post: postField,
  theme: themeField,
  chrome: chromeField,
} as const;

/** The slug a tool names: theme and chrome have one document each. */
export function documentSlug(args: Record<string, unknown>): string {
  return args.kind === "theme" || args.kind === "chrome"
    ? SINGLETON_SLUG
    : slug(args);
}

async function listDocuments({ store }: ToolCall): Promise<unknown> {
  return {
    stored: (await store.list()).map((doc) => ({
      ...doc,
      unpublished_changes: doc.publishedVersion !== doc.version,
    })),
    default_pages: Object.keys(SITE_DEFAULTS.pages),
    default_posts: Object.keys(SITE_DEFAULTS.posts),
    note: "A page or post that is not stored shows its default; edit it with expected_version 0.",
  };
}

async function getDocument({ args, store }: ToolCall): Promise<unknown> {
  const doc = await store.read(kind(args), documentSlug(args));
  if (doc.content === undefined) {
    throw new SiteWriteError("not_found", `no ${doc.kind} "${doc.slug}"`);
  }
  return {
    kind: doc.kind,
    slug: doc.slug,
    version: doc.version,
    published_version: doc.publishedVersion,
    content: doc.content,
  };
}

async function getSchema({ args }: ToolCall): Promise<unknown> {
  const which = text(args, "kind");
  if (which === "section") {
    const type = optionalText(args, "section_type");
    if (!type) {
      return { section_types: Object.keys(sectionField.variants) };
    }
    const variant = (sectionField.variants as Record<string, unknown>)[type];
    if (!variant) {
      throw new SiteWriteError("not_found", `no section type "${type}"`);
    }
    return { section_type: type, props: variant };
  }
  return { kind: which, schema: SCHEMAS[kind(args)] };
}

async function previewLink({ args, store, ctx }: ToolCall): Promise<unknown> {
  const path = optionalText(args, "path") ?? "/";
  if (!path.startsWith("/")) {
    throw new SiteWriteError("invalid", "path must start with /");
  }
  const preview = await previewUrl(store, ctx, path);
  return preview.url
    ? { preview_url: preview.url, expires_at: preview.expiresAt }
    : {
        error: "site_origin_missing",
        message: "SITE_ORIGIN is not set for this environment",
      };
}

export const SITE_READ_HANDLERS = {
  site_list_documents: listDocuments,
  site_get_document: getDocument,
  site_get_schema: getSchema,
  site_preview_link: previewLink,
};
