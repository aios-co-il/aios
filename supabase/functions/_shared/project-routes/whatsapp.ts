/**
 * Sends a project's answer to the WhatsApp chat its request came from, through the Carmen
 * automation that serves that chat: the same line and route run-agent-task uses for a
 * subagent's result.
 */
import type { DbClient } from "../supabase-clients.ts";
import type { CarmenWaNotify } from "../carmen-session-identity.ts";
import {
  findCarmenSessionAutomation,
  sendCarmenReplyViaActionStep,
} from "../carmen.ts";
import { readCarmenConfig } from "../carmen-config.ts";

/** WhatsApp keeps a message readable up to about this length. */
const MAX_WHATSAPP_CHARS = 3_500;

/** The Carmen automation that serves the chat, or null. */
async function chatAutomationId(
  sb: DbClient,
  target: CarmenWaNotify,
): Promise<string | null> {
  return (
    target.automation_id ||
    (
      await findCarmenSessionAutomation(sb, target.tenant_id, null, {
        isGroup: target.is_group,
        chatId: target.chat_id,
        phoneNumber: target.phone_number,
      })
    )?.id ||
    null
  );
}

/** Sends the text to the chat; false when no automation serves it or the send failed. */
export async function sendWhatsAppAnswer(
  sb: DbClient,
  target: CarmenWaNotify,
  text: string,
): Promise<boolean> {
  const automationId = await chatAutomationId(sb, target);
  if (!automationId) {
    console.error(
      `[project-routes] no Carmen automation serves chat ${target.chat_id}`,
    );
    return false;
  }
  return await sendCarmenReplyViaActionStep({
    supabase: sb,
    automationId,
    tenantId: target.tenant_id,
    connectionUserId: target.connection_user_id,
    chatId: target.chat_id,
    phoneNumber: target.phone_number || "",
    isGroup: target.is_group,
    message:
      text.length > MAX_WHATSAPP_CHARS
        ? `${text.slice(0, MAX_WHATSAPP_CHARS)}…`
        : text,
    sendRef: target.phone_number,
  });
}

/**
 * Sends an ogg/opus file to the chat as a voice note (aios#1671) from the Manus line of the
 * Carmen automation that serves it, through send-manus-wa-voice. False when the chat's line is
 * not a Manus line (Green API and Meta send links only) or the send failed; the caller then
 * puts the file's link in the text.
 */
export async function sendWhatsAppVoice(
  sb: DbClient,
  target: CarmenWaNotify,
  audioUrl: string,
): Promise<boolean> {
  const automationId = await chatAutomationId(sb, target);
  if (!automationId) {
    return false;
  }
  const { data: steps, error } = await sb
    .from("automation_flow_steps")
    .select("configuration")
    .eq("tenant_id", target.tenant_id)
    .eq("automation_id", automationId)
    .eq("step_type", "action")
    .eq("action_type", "send_manus_message")
    .order("created_at", { ascending: true })
    .limit(1);
  if (error) {
    console.error(`[project-routes] voice line lookup: ${error.message}`);
    return false;
  }
  const integrationId = steps?.[0]
    ? (readCarmenConfig(steps[0].configuration).integration_id ??
      (await onlyManusLine(sb, target.tenant_id)))
    : null;
  if (!integrationId) {
    console.warn(
      `[project-routes] no Manus line serves chat ${target.chat_id}: voice note sent as a link`,
    );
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
