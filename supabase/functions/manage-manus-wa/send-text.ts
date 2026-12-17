import type { DbClient } from "../_shared/supabase-clients.ts";
import { lineSendIntent } from "../_shared/whatsapp-channel/outbound-intent.ts";
import { gatewayRest } from "./line-gateway.ts";

/** The line send_message goes out on, as manage-manus-wa resolved it. */
export type SendLine = {
  base: string;
  instanceId: string;
  apiKey: string;
  /** The line's row; null when the caller named only an instance. */
  integration: { id: string; tenant_id: string | null } | null;
};

/**
 * send_message's text on the line's gateway, answered with where it went. Like
 * send-manus-wa-message, it records the send's outbound intent first, so the self-chat echo
 * guard knows the mirror, and releases the intent when the gateway call throws.
 */
export async function sendLineText(
  db: Pick<DbClient, "from">,
  line: SendLine,
  send: { to: string; message: string },
  headers: Record<string, string>,
): Promise<Response> {
  const owner = line.integration;
  const intent = owner?.tenant_id
    ? await lineSendIntent(
        db,
        { id: owner.id, tenant_id: owner.tenant_id },
        send.to,
        send.message,
      )
    : null;
  try {
    const result = await gatewayRest(
      line.base,
      `/api/v1/instances/${line.instanceId}/send/text`,
      "POST",
      line.apiKey,
      { to: send.to, body: send.message },
    );
    return Response.json(
      { success: true, sentTo: send.to, result },
      { headers },
    );
  } catch (err) {
    await intent?.release();
    throw err;
  }
}
