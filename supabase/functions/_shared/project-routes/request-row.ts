/** The carmen_project_requests row of one hand-off (aios#1624): where its answer goes. */
import type { DbClient } from "../supabase-clients.ts";
import type { CarmenWaNotify } from "../carmen-session-identity.ts";
import type { ProjectSend, ProjectSendResult } from "./send.ts";

/** Records the request before it is sent, so an answer can never arrive for an unknown one. */
export async function recordRequest(
  sb: DbClient,
  send: ProjectSend,
): Promise<string> {
  const { data, error } = await sb
    .from("carmen_project_requests")
    .insert({
      tenant_id: send.tenantId,
      route_id: send.route.id,
      user_id: send.userId,
      conversation_id: send.conversationId,
      channel: send.replyWhatsapp ? "whatsapp" : "app",
      reply_whatsapp: send.replyWhatsapp
        ? whatsAppTargetRow(send.replyWhatsapp, send.voiceNote === true)
        : null,
      watch: send.watch
        ? { text: send.content, integration_id: send.watch.integrationId }
        : null,
      group_request_id: send.groupRequestId ?? null,
    })
    .select("id")
    .single();
  if (error) {
    throw new Error(`record project request: ${error.message}`);
  }
  return data.id;
}

/** The WhatsApp origin as the request row stores it; voice_note marks a spoken request. */
function whatsAppTargetRow(target: CarmenWaNotify, voiceNote: boolean) {
  return {
    surface: target.surface,
    tenant_id: target.tenant_id,
    automation_id: target.automation_id,
    connection_user_id: target.connection_user_id,
    chat_id: target.chat_id,
    phone_number: target.phone_number,
    is_group: target.is_group,
    ...(voiceNote ? { voice_note: true } : {}),
  };
}

/** Writes the hand-off's verdict on the request; an unconfirmed one counts as sent. */
export async function closeRequest(
  sb: DbClient,
  tenantId: string,
  requestId: string,
  result: Omit<ProjectSendResult, "requestId">,
): Promise<void> {
  const { error } = await sb
    .from("carmen_project_requests")
    .update({
      status: result.status === "failed" ? "failed" : "sent",
      error: result.error ?? null,
    })
    .eq("tenant_id", tenantId)
    .eq("id", requestId);
  if (error) {
    console.error(
      `[project-routes] request ${requestId} verdict not saved: ${error.message}`,
    );
  }
}
