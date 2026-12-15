// send-green-api-message: the checks between choosing the chat and sending:
// the client send guard, staging safe mode and the identical-lead lock.
import { refuseClientSend } from "../../_shared/client-send/sender-step.ts";
import { claimIdenticalWhatsAppSend } from "../../_shared/facebook-lead-dedup.ts";
import { checkWhatsAppSend } from "../../_shared/integration-guard.ts";
import {
  type DbClient,
  serviceClient,
} from "../../_shared/supabase-clients.ts";
import { reply } from "../respond.ts";
import type { SendRequest } from "../request/send-request.ts";

export type ChatSend = {
  tenantId: string;
  chatId: string;
  groupChatId: string | undefined;
  isServiceRole: boolean;
  body: SendRequest;
};

/** The answer that stops the send (a refusal or a skipped duplicate), else null. */
export async function stopBeforeSend(
  admin: DbClient,
  send: ChatSend,
): Promise<Response | null> {
  const { body, chatId, groupChatId } = send;
  const refused = await refuseClientSend(serviceClient(), {
    functionName: "send-green-api-message",
    tenantId: send.tenantId,
    channel: "whatsapp",
    address: chatId,
    groupId: groupChatId ? (body.groupId ?? null) : null,
    isServiceRole: send.isServiceRole,
    body: {
      sendKind: body.sendKind,
      sendRef: body.sendRef,
      clientId: body.clientId,
    },
  });
  if (refused) {
    return refused;
  }
  const guard = checkWhatsAppSend(
    groupChatId ? `group:${groupChatId}` : chatId,
  );
  if (guard.decision === "BLOCK") {
    console.warn("[send-green-api] blocked by integration-guard", guard);
    return reply(
      {
        error: "blocked_by_staging_safe_mode",
        reason: guard.reason,
        environment: guard.environment,
      },
      403,
    );
  }
  const claim = await claimIdenticalWhatsAppSend(admin, {
    tenantId: send.tenantId,
    chatId,
    message: body.message,
  });
  if (claim.duplicate) {
    return reply({ success: true, skipped: "duplicate_identical_whatsapp" });
  }
  return null;
}
