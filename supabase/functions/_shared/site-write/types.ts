/**
 * The shapes site-editor answers with, shared by the edge write module and the editing screen in
 * the app. This file imports no client, so the app can import it.
 */
import type { Tables } from "../database.types.ts";
import type { Field, VariantsField } from "../site/fields.ts";
import type { SITE_DEFAULTS } from "../site/defaults/index.ts";

export type DocumentKind = "page" | "post" | "theme" | "chrome";

export type SiteDocument = Tables<"site_documents">;

export type SiteRevision = Pick<
  Tables<"site_document_revisions">,
  | "id"
  | "version"
  | "action"
  | "actor_id"
  | "actor_kind"
  | "created_at"
  | "content"
>;

export interface SiteMediaItem {
  id: string;
  path: string;
  file: string;
  kind: string;
  alt: string;
  created_at: string;
}

/** site-editor `get`: the site, its stored documents, the defaults and each kind's schema. */
export interface EditorState {
  site: Tables<"site_sites">;
  documents: Array<SiteDocument>;
  defaults: typeof SITE_DEFAULTS;
  schema: Record<DocumentKind, Field> & { section: VariantsField };
}

/** A refusal's code, as site-editor sends it in `error`. */
export type SiteWriteErrorCode =
  "forbidden" | "not_found" | "conflict" | "invalid";
