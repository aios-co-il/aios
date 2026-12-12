// send-manus-wa-message: the checks between choosing the address and
// sending: the client send guard (AIO-261) and staging safe mode.
import { refuseClientSend } from "../../_shared/client-send/sender-step.ts";
import { checkWhatsAppSend } from "../../_shared/integration-guard.ts";
import { serviceClient } from "../../_shared/supabase-clients.ts";
import type { SendRequest } from "../request/send-request.ts";
import { reply } from "../respond.ts";

/** The response that stops the send, else null. */
export async function stopBeforeSend(input: {
  tenantId: string;
  to: string;
  groupChatId: string | undefined;
  isServiceRole: boolean;
  body: SendRequest;
}): Promise<Response | null> {
  const { tenantId, to, groupChatId, isServiceRole, body } = input;
  const refused = await refuseClientSend(serviceClient(), {
    functionName: "send-manus-wa-message",
    tenantId,
    channel: "whatsapp",
    address: to,
    groupId: groupChatId ? body.groupId : null,
    isServiceRole,
    body,
  });
  if (refused) {
    return refused;
  }
  const guard = checkWhatsAppSend(groupChatId ? `group:${groupChatId}` : to);
  if (guard.decision === "BLOCK") {
    console.warn("[send-manus-wa] blocked by integration-guard", guard);
    return reply(
      {
        error: "blocked_by_staging_safe_mode",
        reason: guard.reason,
        environment: guard.environment,
      },
      403,
    );
  }
  return null;
}
