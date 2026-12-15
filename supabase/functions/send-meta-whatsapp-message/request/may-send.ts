// send-meta-whatsapp-message: the checks before any line is touched: tenant
// membership, the client send guard and staging safe mode.
import { refuseClientSend } from "../../_shared/client-send/sender-step.ts";
import { checkWhatsAppSend } from "../../_shared/integration-guard.ts";
import { lineStore } from "../../_shared/report-sender/line-store.ts";
import type { DbClient } from "../../_shared/supabase-clients.ts";
import { reply } from "../respond.ts";
import type { SendRequest } from "./send-request.ts";

export type SendCheck = {
  tenantId: string;
  to: string;
  userId: string;
  isServiceRole: boolean;
  body: SendRequest;
};

/**
 * The answer that refuses the send, else whether the user is a super admin
 * (the line check needs it).
 */
export async function checkMaySend(
  admin: DbClient,
  send: SendCheck,
): Promise<{ superAdmin: boolean } | Response> {
  const access = lineStore(admin);
  // callerMaySendForTenant's rule, kept inline because the super-admin flag
  // also drives the line ownership check.
  const [member, superAdmin] = await Promise.all([
    access.isMember(send.tenantId, send.userId),
    access.isSuperAdmin(send.userId),
  ]);
  if (!member && !superAdmin) {
    return reply({ error: "forbidden" }, 403);
  }
  const refused = await refuseClientSend(admin, {
    functionName: "send-meta-whatsapp-message",
    tenantId: send.tenantId,
    channel: "whatsapp",
    address: send.to,
    groupId: null,
    isServiceRole: send.isServiceRole,
    body: send.body,
  });
  if (refused) {
    return refused;
  }
  const guard = checkWhatsAppSend(send.to);
  if (guard.decision === "BLOCK") {
    console.warn("[send-meta-whatsapp] blocked by integration-guard", guard);
    return reply(
      {
        error: "blocked_by_staging_safe_mode",
        reason: guard.reason,
        environment: guard.environment,
      },
      403,
    );
  }
  return { superAdmin };
}
