/**
 * The only code that writes site content (docs/site-cms-plan.md §3.4). Every write validates the
 * content against the section schemas and calls a write RPC with the service role, as an editor
 * from resolveEditor. The editing screen (site-editor) and the Claude/Carmen tools both call it,
 * so no caller can store content that skipped validation.
 */
import type { DbClient } from "../supabase-clients.ts";
import type { Json } from "../database.types.ts";
import {
  chromeField,
  parsePage,
  postField,
  themeField,
} from "../site/documents.ts";
import { parseField, type ParseResult } from "../site/parse.ts";
import {
  type DocumentKind,
  type Editor,
  ensureSite,
  type SiteDocument,
  SiteWriteError,
} from "./editor.ts";

/** Checks content against its kind's schema; returns the checked copy. */
export function validateDocument(
  kind: DocumentKind,
  content: unknown,
): ParseResult<unknown> {
  switch (kind) {
    case "page":
      return parsePage(content);
    case "post":
      return parseField(postField, content);
    case "theme":
      return parseField(themeField, content);
    case "chrome":
      return parseField(chromeField, content);
  }
}

/** Saves a document's draft after validating it. Version 0 creates the document. */
export async function saveDraft(
  db: DbClient,
  editor: Editor,
  input: {
    kind: DocumentKind;
    slug: string;
    content: unknown;
    expectedVersion: number;
  },
): Promise<SiteDocument> {
  const checked = validateDocument(input.kind, input.content);
  if (!checked.ok) {
    throw new SiteWriteError(
      "invalid",
      "content fails its schema",
      checked.issues,
    );
  }

  const site = await ensureSite(db, editor);
  return writeResult(
    "site_save_draft",
    await db.rpc("site_save_draft", {
      _tenant_id: editor.tenantId,
      _site_id: site.id,
      _kind: input.kind,
      _slug: input.slug,
      _content: checked.value as Json,
      _expected_version: input.expectedVersion,
      _actor_id: editor.userId,
      _actor_kind: editor.actorKind,
    }),
  );
}

/** Publishes the draft at `expectedVersion`. */
export async function publishDocument(
  db: DbClient,
  editor: Editor,
  input: { documentId: string; expectedVersion: number },
): Promise<SiteDocument> {
  return writeResult(
    "site_publish",
    await db.rpc("site_publish", {
      _tenant_id: editor.tenantId,
      _document_id: input.documentId,
      _expected_version: input.expectedVersion,
      _actor_id: editor.userId,
      _actor_kind: editor.actorKind,
    }),
  );
}

/** Puts back and publishes version `toVersion` as a new version. */
export async function rollbackDocument(
  db: DbClient,
  editor: Editor,
  input: { documentId: string; toVersion: number; expectedVersion: number },
): Promise<SiteDocument> {
  return writeResult(
    "site_rollback",
    await db.rpc("site_rollback", {
      _tenant_id: editor.tenantId,
      _document_id: input.documentId,
      _to_version: input.toVersion,
      _expected_version: input.expectedVersion,
      _actor_id: editor.userId,
      _actor_kind: editor.actorKind,
    }),
  );
}

/** A document's revisions, newest first, with who made each. */
export async function readHistory(
  db: DbClient,
  editor: Editor,
  documentId: string,
) {
  const { data, error } = await db
    .from("site_document_revisions")
    .select("id,version,action,actor_id,actor_kind,created_at,content")
    .eq("tenant_id", editor.tenantId)
    .eq("document_id", documentId)
    .order("id", { ascending: false })
    .limit(100);
  if (error) {
    throw new Error(`history lookup failed: ${error.message}`);
  }
  return data;
}

/** The document a write RPC returned, or its named refusal as SiteWriteError. */
function writeResult(
  fn: string,
  result: { data: SiteDocument | null; error: { message: string } | null },
): SiteDocument {
  if (result.error) {
    throw (
      refusalOf(result.error.message) ??
      new Error(`${fn} failed: ${result.error.message}`)
    );
  }
  if (!result.data) {
    throw new Error(`${fn} returned no document`);
  }
  return result.data;
}

/** The SiteWriteError for an RPC's named exception, or undefined for any other failure. */
export function refusalOf(message: string): SiteWriteError | undefined {
  if (message.includes("site_version_conflict")) {
    return new SiteWriteError(
      "conflict",
      "someone saved this document since you read it; reload and try again",
    );
  }
  if (message.includes("site_forbidden")) {
    return new SiteWriteError("forbidden", "site_editor permission required");
  }
  if (/site_(document|revision)?_?not_found/.test(message)) {
    return new SiteWriteError("not_found", "document or version not found");
  }
  return undefined;
}
