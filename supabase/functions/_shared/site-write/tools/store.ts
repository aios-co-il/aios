/**
 * What the Claude/Carmen site tools read and write, as one interface (docs/site-cms-plan.md §3.7).
 * databaseStore is the real one, over the same write module the editing screen uses; tests use a
 * fake. Every method acts as the editor it was opened for.
 */
import type { DbClient } from "../../supabase-clients.ts";
import type { PublicFetchResult } from "../../public-fetch.ts";
import { SITE_DEFAULTS } from "../../site/defaults/index.ts";
import { type DocumentKind, type Editor, ensureSite } from "../editor.ts";
import { uploadMedia } from "../media.ts";
import { createPreviewToken } from "../preview.ts";
import { publishDocument, saveDraft } from "../writes.ts";

/** A document's current content: its stored draft, or the default before its first save. */
export interface CurrentDocument {
  kind: DocumentKind;
  slug: string;
  content: unknown;
  /** 0 before the first save. */
  version: number;
  documentId: string | null;
  publishedVersion: number | null;
}

export interface DocumentSummary {
  kind: DocumentKind;
  slug: string;
  version: number;
  publishedVersion: number | null;
}

export interface SiteToolStore {
  list(): Promise<Array<DocumentSummary>>;
  read(kind: DocumentKind, slug: string): Promise<CurrentDocument>;
  save(
    kind: DocumentKind,
    slug: string,
    content: unknown,
    expectedVersion: number,
  ): Promise<DocumentSummary>;
  publish(
    documentId: string,
    expectedVersion: number,
  ): Promise<DocumentSummary>;
  previewToken(): Promise<{ token: string; expiresAt: string }>;
  uploadFromUrl(
    url: string,
    alt: string,
  ): Promise<{ file: string; kind: "image" | "video" }>;
}

/** The singleton documents' slug. */
export const SINGLETON_SLUG = "default";

/** The content a document shows before its first save, if it has a default. */
export function defaultContent(kind: DocumentKind, slug: string): unknown {
  const pages: Record<string, unknown> = SITE_DEFAULTS.pages;
  const posts: Record<string, unknown> = SITE_DEFAULTS.posts;
  switch (kind) {
    case "page":
      return pages[slug];
    case "post":
      return posts[slug];
    case "theme":
      return SITE_DEFAULTS.theme;
    case "chrome":
      return SITE_DEFAULTS.chrome;
  }
}

function summaryOf(row: {
  kind: string;
  slug: string;
  version: number;
  published_version: number | null;
}): DocumentSummary {
  return {
    kind: row.kind as DocumentKind,
    slug: row.slug,
    version: row.version,
    publishedVersion: row.published_version,
  };
}

/** The store over the database, as `editor`; `fetchPublic` fetches a file by URL. */
export function databaseStore(
  db: DbClient,
  editor: Editor,
  fetchPublic: (
    url: string,
    options: { maxBytes: number; accept: string; timeoutMs: number },
  ) => Promise<PublicFetchResult>,
): SiteToolStore {
  function site() {
    return ensureSite(db, editor);
  }
  async function rows() {
    const { data, error } = await db
      .from("site_documents")
      .select("id,kind,slug,version,published_version,draft")
      .eq("tenant_id", editor.tenantId)
      .eq("site_id", (await site()).id);
    if (error) {
      throw new Error(`document lookup failed: ${error.message}`);
    }
    return data;
  }

  return {
    list: async () => (await rows()).map(summaryOf),
    read: async (kind, slug) => {
      const row = (await rows()).find(
        (doc) => doc.kind === kind && doc.slug === slug,
      );
      return {
        kind,
        slug,
        content: row ? row.draft : defaultContent(kind, slug),
        version: row?.version ?? 0,
        documentId: row?.id ?? null,
        publishedVersion: row?.published_version ?? null,
      };
    },
    save: async (kind, slug, content, expectedVersion) =>
      summaryOf(
        await saveDraft(db, editor, { kind, slug, content, expectedVersion }),
      ),
    publish: async (documentId, expectedVersion) =>
      summaryOf(
        await publishDocument(db, editor, { documentId, expectedVersion }),
      ),
    previewToken: async () => createPreviewToken(db, editor, (await site()).id),
    uploadFromUrl: async (url, alt) => {
      const fetched = await fetchPublic(url, {
        maxBytes: 15 * 1024 * 1024,
        accept: "image/*,video/mp4",
        timeoutMs: 30_000,
      });
      if (!fetched.ok) {
        throw new Error(`fetch failed: ${fetched.error ?? fetched.status}`);
      }
      const type = fetched.contentType.split(";")[0].trim().toLowerCase();
      return uploadMedia(db, editor, (await site()).id, {
        bytes: fetched.bytes,
        type,
        alt,
      });
    },
  };
}
