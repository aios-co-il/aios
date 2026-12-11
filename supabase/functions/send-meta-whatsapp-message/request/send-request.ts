// send-meta-whatsapp-message: the request body and the checks that need
// nothing but the body.
import { reply } from "../respond.ts";

export type Template = {
  name?: unknown;
  language?: unknown;
  components?: unknown;
};

export type SendRequest = {
  clientId?: string;
  leadId?: string;
  groupId?: unknown;
  message?: unknown;
  phoneNumber?: unknown;
  tenantId?: unknown;
  integrationId?: string;
  senderUserId?: unknown;
  template?: Template | null;
  sendKind?: unknown;
  sendRef?: unknown;
  [key: string]: unknown;
};

/** The JSON body; a body that is not JSON reads as empty. */
export async function readSendRequest(request: Request): Promise<SendRequest> {
  return await request.json().catch(() => ({}));
}

/**
 * The 400 for a body this function cannot send, else null. Automations that
 * already resolved a destination phone (lead→client alerts) often pass both
 * client_id and lead_id for threading, so an exclusive choice is required
 * only when the phone must be looked up from one entity.
 */
export function refuseBody(
  body: SendRequest,
  isServiceRole: boolean,
): Response | null {
  if (body.clientId && body.leadId && !body.phoneNumber) {
    return reply({ error: "choose_client_or_lead" }, 400);
  }
  if (body.groupId) {
    return reply(
      { error: "Meta WhatsApp Cloud API does not support groups" },
      400,
    );
  }
  if (
    isServiceRole &&
    (typeof body.senderUserId !== "string" || !body.senderUserId)
  ) {
    return reply({ error: "senderUserId_required_for_service_role" }, 400);
  }
  if (!body.message && !body.template?.name) {
    return reply({ error: "message_or_template_required" }, 400);
  }
  return null;
}
