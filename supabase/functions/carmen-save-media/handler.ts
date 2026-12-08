// Carmen: save media from a chat message into the marketing media library.
// Input: { tenant_id, message_id?, media_url?, mime_type?, client_id?, lead_id?, caption?, tags? }
// With message_id, the file is the message's own, kept in wa-media by archiveMessageMedia (Green
// API and Manus lines alike); otherwise media_url is downloaded directly.
import { isGatewayServiceRoleRequest } from "../_shared/auth/edge-caller-auth.ts";
import type { Fetcher } from "../_shared/carmen/whatsapp-picture/fetch.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import { messageFile, urlFile } from "./files.ts";
import { saveToLibrary } from "./library.ts";
import { corsHeaders, reply } from "./reply.ts";

/** What the handler needs from its environment; tests pass fakes. */
export type SaveMediaDeps = {
  sb: DbClient;
  serviceRoleKeys: Array<string>;
  fetcher?: Fetcher;
};

/** The request body; message_id or media_url names the file. */
export type SaveMediaBody = {
  tenant_id?: string;
  message_id?: string;
  media_url?: string;
  mime_type?: string;
  client_id?: string;
  lead_id?: string;
  caption?: string;
  tags?: unknown;
  created_by?: string;
};

/** A file to save, with what the message says about it. */
export type MediaFile = {
  blob: Blob;
  mime?: string;
  caption?: string;
  clientId?: string | null;
  leadId?: string | null;
  sourceMessageId?: string;
};

/** Saves one file into the tenant's media library. */
export async function handleSaveMedia(
  req: Request,
  deps: SaveMediaDeps,
): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  // The body names the tenant, so only a trusted server caller may send it: a signed-in user
  // could otherwise write into any org's library.
  if (
    !isGatewayServiceRoleRequest(
      req.headers.get("authorization"),
      deps.serviceRoleKeys,
    )
  ) {
    return reply({ error: "forbidden" }, 403);
  }
  try {
    const body: SaveMediaBody = await req.json().catch(() => ({}));
    if (!body.tenant_id) {
      return reply({ error: "tenant_id required" }, 400);
    }
    // An explicit media_url wins, as before; the message then lends only its details.
    const file = body.media_url
      ? await urlFile(deps, body.media_url, body.tenant_id, body.message_id)
      : await messageFile(deps, body.tenant_id, body.message_id);
    if ("error" in file) {
      return reply(file.error, file.status);
    }

    return await saveToLibrary(deps.sb, body.tenant_id, body, file);
  } catch (err) {
    console.error("[carmen-save-media]", err);
    return reply(
      { error: err instanceof Error ? err.message : String(err) },
      500,
    );
  }
}
