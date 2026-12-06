/**
 * Who edits a site, and what they read (docs/site-cms-plan.md §3.4). The writes themselves are in
 * writes.ts; every caller starts here with resolveEditor, which checks `user_can_edit_site`.
 */
import type { DbClient } from "../supabase-clients.ts";
import type { Tables } from "../database.types.ts";
import {
  chromeField,
  pageField,
  postField,
  themeField,
} from "../site/documents.ts";
import type { Issue } from "../site/parse.ts";
import type {
  DocumentKind,
  EditorState,
  SiteDocument,
  SiteWriteErrorCode,
} from "./types.ts";

export type { DocumentKind, SiteDocument };
import { sectionField } from "../site/section-types.ts";
import { SITE_DEFAULTS } from "../site/defaults/index.ts";

/** The AIOS marketing site's key; one row per tenant in site_sites. */
export const AIOS_SITE_KEY = "aios";

export type ActorKind = "user" | "claude" | "carmen";

/** Who is writing, and in which tenant. */
export interface Editor {
  userId: string;
  tenantId: string;
  actorKind: ActorKind;
}

/** A refusal the caller shows as it is: forbidden, not found, conflict or invalid content. */
export class SiteWriteError extends Error {
  constructor(
    readonly code: SiteWriteErrorCode,
    message: string,
    readonly issues: Array<Issue> = [],
  ) {
    super(message);
    this.name = "SiteWriteError";
  }
}

/** The editor for `userId` in their active tenant, or a forbidden error. */
export async function resolveEditor(
  db: DbClient,
  userId: string,
  actorKind: ActorKind,
): Promise<Editor> {
  const { data: tenantId, error } = await db.rpc("get_user_tenant_id", {
    _user_id: userId,
  });
  if (error) {
    throw new Error(`tenant lookup failed: ${error.message}`);
  }
  if (!tenantId) {
    throw new SiteWriteError("forbidden", "no active organization");
  }
  return editorInTenant(db, userId, tenantId, actorKind);
}

/** The editor for `userId` in `tenantId`, or a forbidden error. */
export async function editorInTenant(
  db: DbClient,
  userId: string,
  tenantId: string,
  actorKind: ActorKind,
): Promise<Editor> {
  const { data: allowed, error } = await db.rpc("user_can_edit_site", {
    _user_id: userId,
    _tenant_id: tenantId,
  });
  if (error) {
    throw new Error(`permission check failed: ${error.message}`);
  }
  if (!allowed) {
    throw new SiteWriteError("forbidden", "site_editor permission required");
  }

  return { userId, tenantId, actorKind };
}

/** The tenant's AIOS site, created on first use. */
export async function ensureSite(
  db: DbClient,
  editor: Editor,
): Promise<Tables<"site_sites">> {
  const { error: insertError } = await db
    .from("site_sites")
    .upsert(
      { tenant_id: editor.tenantId, key: AIOS_SITE_KEY },
      { onConflict: "tenant_id,key", ignoreDuplicates: true },
    );
  if (insertError) {
    throw new Error(`site create failed: ${insertError.message}`);
  }

  const { data, error } = await db
    .from("site_sites")
    .select("*")
    .eq("tenant_id", editor.tenantId)
    .eq("key", AIOS_SITE_KEY)
    .single();
  if (error) {
    throw new Error(`site lookup failed: ${error.message}`);
  }
  return data;
}

/** The site's documents, the defaults a missing document shows, and the schema of each kind. */
export async function readEditorState(
  db: DbClient,
  editor: Editor,
): Promise<EditorState> {
  const site = await ensureSite(db, editor);
  const { data: documents, error } = await db
    .from("site_documents")
    .select("*")
    .eq("tenant_id", editor.tenantId)
    .eq("site_id", site.id)
    .order("kind")
    .order("slug");
  if (error) {
    throw new Error(`document lookup failed: ${error.message}`);
  }

  return {
    site,
    documents,
    defaults: SITE_DEFAULTS,
    schema: {
      page: pageField,
      post: postField,
      theme: themeField,
      chrome: chromeField,
      section: sectionField,
    },
  };
}
