// `POST /wa-media-archive` with `{ tenant_id, message_id }`: keeps a message's file as it
// arrives. Only the service role may call it (behind the JWT gateway); the chat_messages insert
// trigger (wa_media_archive_on_insert) sends it for each Green API file, while the provider's
// download address still works.
import { isGatewayServiceRoleRequest } from "../_shared/auth/edge-caller-auth.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import { archiveMessageMedia } from "../_shared/wa-media/archive.ts";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** Keeps the named message's file, for a service-role caller only. */
export async function handleWaMediaArchive(
  req: Request,
  sb: DbClient,
  serviceRoleKeys: Array<string>,
): Promise<Response> {
  if (req.method !== "POST") {
    return json({ error: "method not allowed" }, 405);
  }
  if (
    !isGatewayServiceRoleRequest(
      req.headers.get("authorization"),
      serviceRoleKeys,
    )
  ) {
    return json({ error: "forbidden" }, 403);
  }
  const body: unknown = await req.json().catch(() => null);
  const fields =
    typeof body === "object" && body !== null
      ? (body as { tenant_id?: unknown; message_id?: unknown })
      : {};
  const tenantId = typeof fields.tenant_id === "string" ? fields.tenant_id : "";
  const messageId =
    typeof fields.message_id === "string" ? fields.message_id : "";
  if (!UUID.test(tenantId) || !UUID.test(messageId)) {
    return json({ error: "tenant_id and message_id required" }, 400);
  }

  const archived = await archiveMessageMedia(sb, tenantId, messageId);
  if (!archived.ok) {
    console.warn(`[wa-media] not kept at arrival: ${archived.refusal}`);
    return json({ ok: false, refusal: archived.refusal }, 200);
  }

  return json({ ok: true, path: archived.media.path }, 200);
}

/** A JSON answer. */
function json(body: Record<string, unknown>, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });
}
