/**
 * site-editor: reads and writes site content as the signed-in user, through the shared write
 * module. Every action needs the site_editor permission in the user's active tenant.
 */
import { corsHeaders } from "../_shared/cors.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import {
  type Editor,
  ensureSite,
  readEditorState,
  resolveEditor,
  SiteWriteError,
} from "../_shared/site-write/editor.ts";
import {
  publishDocument,
  readHistory,
  rollbackDocument,
  saveDraft,
} from "../_shared/site-write/writes.ts";
import { kindOf, readJson, stringOf, versionOf } from "./body.ts";
import { listMedia, uploadMedia } from "../_shared/site-write/media.ts";
import { createPreviewToken } from "../_shared/site-write/preview.ts";

export interface SiteEditorDeps {
  db: DbClient;
  /** The user of a bearer token, or null when it is not a valid user session. */
  userIdOf(authorization: string): Promise<string | null>;
}

const STATUS = { forbidden: 403, not_found: 404, conflict: 409, invalid: 422 };

/** Answers one site-editor request. */
export async function handleSiteEditor(
  request: Request,
  deps: SiteEditorDeps,
): Promise<Response> {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (request.method !== "POST") {
    return reply(405, { error: "method_not_allowed" });
  }

  const authorization = request.headers.get("Authorization") ?? "";
  const userId = authorization ? await deps.userIdOf(authorization) : null;
  if (!userId) {
    return reply(401, { error: "unauthorized" });
  }

  try {
    const editor = await resolveEditor(deps.db, userId, "user");
    const isUpload = (request.headers.get("Content-Type") ?? "").startsWith(
      "multipart/form-data",
    );

    return isUpload
      ? await handleUpload(request, deps.db, editor)
      : await handleAction(await readJson(request), deps.db, editor);
  } catch (error) {
    if (error instanceof SiteWriteError) {
      console.warn("site-editor: refused", userId, error.code, error.message);
      return reply(STATUS[error.code], {
        error: error.code,
        message: error.message,
        issues: error.issues,
      });
    }
    console.error("site-editor: failed", userId, error);
    return reply(500, { error: "internal_error" });
  }
}

/** Runs one JSON action. */
async function handleAction(
  body: Record<string, unknown>,
  db: DbClient,
  editor: Editor,
): Promise<Response> {
  switch (body.action) {
    case "get":
      return reply(200, await readEditorState(db, editor));
    case "save_draft":
      return reply(200, {
        document: await saveDraft(db, editor, {
          kind: kindOf(body.kind),
          slug: stringOf(body.slug, "slug"),
          content: body.content,
          expectedVersion: versionOf(body.expected_version, 0),
        }),
      });
    case "publish":
      return reply(200, {
        document: await publishDocument(db, editor, {
          documentId: stringOf(body.document_id, "document_id"),
          expectedVersion: versionOf(body.expected_version, 1),
        }),
      });
    case "rollback":
      return reply(200, {
        document: await rollbackDocument(db, editor, {
          documentId: stringOf(body.document_id, "document_id"),
          toVersion: versionOf(body.to_version, 1),
          expectedVersion: versionOf(body.expected_version, 1),
        }),
      });
    case "history":
      return reply(200, {
        revisions: await readHistory(
          db,
          editor,
          stringOf(body.document_id, "document_id"),
        ),
      });
    case "list_media": {
      const site = await ensureSite(db, editor);
      return reply(200, { media: await listMedia(db, editor, site.id) });
    }
    case "preview_link": {
      const site = await ensureSite(db, editor);
      return reply(200, await createPreviewToken(db, editor, site.id));
    }
    default:
      throw new SiteWriteError("invalid", "unknown action");
  }
}

/** Stores the `file` field of a multipart upload, with its optional `alt`. */
async function handleUpload(
  request: Request,
  db: DbClient,
  editor: Editor,
): Promise<Response> {
  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) {
    throw new SiteWriteError("invalid", "file is required");
  }

  const site = await ensureSite(db, editor);
  const alt = form.get("alt");
  return reply(
    200,
    await uploadMedia(db, editor, site.id, {
      bytes: new Uint8Array(await file.arrayBuffer()),
      type: file.type,
      alt: typeof alt === "string" ? alt : "",
    }),
  );
}

function reply(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
