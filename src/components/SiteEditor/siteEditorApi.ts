import { supabase } from "@/integrations/supabase/client";
import { invokeEdgeFunction } from "@/lib/edgeFunctionInvoke";
import type {
  DocumentKind,
  EditorState,
  SiteDocument,
  SiteMediaItem,
  SiteRevision,
} from "@functions/_shared/site-write/types.ts";

/** The site's documents, defaults and schemas; throws "forbidden" without site_editor. */
export function fetchEditorState(): Promise<EditorState> {
  return invokeEdgeFunction<EditorState>("site-editor", { action: "get" });
}

/** Saves a draft; version 0 creates the document. */
export async function saveDraft(input: {
  kind: DocumentKind;
  slug: string;
  content: unknown;
  expectedVersion: number;
}): Promise<SiteDocument> {
  const { document } = await invokeEdgeFunction<{ document: SiteDocument }>(
    "site-editor",
    {
      action: "save_draft",
      kind: input.kind,
      slug: input.slug,
      content: input.content,
      expected_version: input.expectedVersion,
    },
  );
  return document;
}

/** Publishes the draft at `expectedVersion`. */
export async function publishDocument(
  documentId: string,
  expectedVersion: number,
): Promise<SiteDocument> {
  const { document } = await invokeEdgeFunction<{ document: SiteDocument }>(
    "site-editor",
    {
      action: "publish",
      document_id: documentId,
      expected_version: expectedVersion,
    },
  );
  return document;
}

/** Puts back and publishes an earlier version. */
export async function rollbackDocument(input: {
  documentId: string;
  toVersion: number;
  expectedVersion: number;
}): Promise<SiteDocument> {
  const { document } = await invokeEdgeFunction<{ document: SiteDocument }>(
    "site-editor",
    {
      action: "rollback",
      document_id: input.documentId,
      to_version: input.toVersion,
      expected_version: input.expectedVersion,
    },
  );
  return document;
}

/** A document's revisions, newest first. */
export async function fetchHistory(
  documentId: string,
): Promise<Array<SiteRevision>> {
  const { revisions } = await invokeEdgeFunction<{
    revisions: Array<SiteRevision>;
  }>("site-editor", { action: "history", document_id: documentId });
  return revisions;
}

/** The site's uploaded files, newest first. */
export async function fetchMedia(): Promise<Array<SiteMediaItem>> {
  const { media } = await invokeEdgeFunction<{ media: Array<SiteMediaItem> }>(
    "site-editor",
    { action: "list_media" },
  );
  return media;
}

/** A two-hour token that shows the drafts. */
export function createPreviewLink(): Promise<{
  token: string;
  expiresAt: string;
}> {
  return invokeEdgeFunction("site-editor", { action: "preview_link" });
}

/** Uploads an image or mp4; returns the `media:` name content uses. */
export async function uploadMedia(file: File, alt: string): Promise<string> {
  const form = new FormData();
  form.append("file", file);
  form.append("alt", alt);

  const { data, error } = await supabase.functions.invoke<{ file: string }>(
    "site-editor",
    { body: form },
  );
  if (error || !data) {
    throw error ?? new Error("upload failed");
  }
  return data.file;
}
