/**
 * A project's recorded answer as a WhatsApp voice note (aios#1671), from the line its text
 * answer leaves from.
 */
import type { DbClient } from "../supabase-clients.ts";
import type { CarmenWaNotify } from "../carmen-session-identity.ts";
import { readCarmenConfig } from "../carmen-config.ts";
import { authorizeClientSend } from "../client-send/authorize.ts";
import { clientSendRefusalOf } from "../client-send/sender-step.ts";
import type { ClientSendGuard } from "../client-send/types.ts";
import { toGatewayPhone } from "../telephony/phone.ts";
import { chatAutomationId } from "./whatsapp.ts";

/** The send steps a Carmen reply may leave through, as the text route reads them. */
const SEND_STEP_TYPES = [
  "send_manus_message",
  "send_greenapi_message",
  "send_green_api_message",
  "send_meta_whatsapp_message",
];

/**
 * Sends an ogg/opus file to the chat as a voice note (aios#1671) through send-manus-wa-voice,
 * from the line the text answer leaves from: the automation's earliest send step, as
 * sendCarmenReplyViaActionStep picks it. False when that step is not a Manus step (Green API
 * and Meta send links only), the client send guard refuses the chat, or the send failed; the
 * caller then puts the file's link in the text.
 */
export async function sendWhatsAppVoice(
  sb: DbClient,
  target: CarmenWaNotify,
  audioUrl: string,
  guard: ClientSendGuard = (request) => authorizeClientSend(sb, request),
): Promise<boolean> {
  const automationId = await chatAutomationId(sb, target);
  if (!automationId) {
    return false;
  }
  const { data: steps, error } = await sb
    .from("automation_flow_steps")
    .select("action_type, configuration")
    .eq("tenant_id", target.tenant_id)
    .eq("automation_id", automationId)
    .eq("step_type", "action")
    .in("action_type", SEND_STEP_TYPES)
    .order("created_at", { ascending: true })
    .limit(1);
  if (error) {
    console.error(`[project-routes] voice line lookup: ${error.message}`);
    return false;
  }
  const step = steps?.[0];
  if (step?.action_type !== "send_manus_message") {
    return false;
  }
  const cfg = readCarmenConfig(step.configuration);
  const integrationId =
    cfg.green_api_integration_id ||
    cfg.integration_id ||
    (await onlyManusLine(sb, target.tenant_id));
  if (!integrationId) {
    console.warn(
      `[project-routes] no Manus line serves chat ${target.chat_id}: voice note sent as a link`,
    );
    return false;
  }
  if (await voiceRefused(sb, target, guard)) {
    return false;
  }
  const { error: sendError } = await sb.functions.invoke(
    "send-manus-wa-voice",
    {
      body: {
        tenant_id: target.tenant_id,
        integration_id: integrationId,
        to: target.chat_id,
        audio_url: audioUrl,
      },
    },
  );
  if (sendError) {
    console.error(
      `[project-routes] voice note not sent from line ${integrationId}: ${sendError.message}`,
    );
    return false;
  }
  return true;
}

/**
 * Whether the client send guard refuses this chat, checked as send-manus-wa-message checks the
 * text answer (a Carmen send for the author in send_ref), so a refused chat gets no audio.
 */
async function voiceRefused(
  sb: DbClient,
  target: CarmenWaNotify,
  guard: ClientSendGuard,
): Promise<boolean> {
  let groupId: string | null = null;
  if (target.is_group) {
    const { data: group } = await sb
      .from("whatsapp_groups")
      .select("id")
      .eq("tenant_id", target.tenant_id)
      .eq("group_chat_id", target.chat_id)
      .maybeSingle();
    groupId = group?.id ?? null;
    if (!groupId) {
      return true;
    }
  }
  const refused = await clientSendRefusalOf(guard, {
    functionName: "send-manus-wa-voice",
    tenantId: target.tenant_id,
    channel: "whatsapp",
    address: target.is_group
      ? target.chat_id
      : toGatewayPhone(target.phone_number || ""),
    groupId,
    isServiceRole: true,
    body: { sendKind: "carmen", sendRef: target.phone_number },
  });
  if (refused) {
    console.warn(
      `[project-routes] client send guard refused the voice note to chat ${target.chat_id}`,
    );
  }
  return refused !== null;
}

/** The tenant's Manus line when it has exactly one active, as an unpinned step sends from it. */
async function onlyManusLine(
  sb: DbClient,
  tenantId: string,
): Promise<string | null> {
  const { data, error } = await sb
    .from("tenant_integrations")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("integration_type", "manus_wa")
    .eq("is_active", true)
    .limit(2);
  if (error) {
    console.error(`[project-routes] Manus line lookup: ${error.message}`);
    return null;
  }
  return data?.length === 1 ? data[0].id : null;
}
