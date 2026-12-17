import { logCampaignerMessage } from "../campaigner/chat-log.ts";
import { resolveCampaignerChatId } from "../campaigner/chat-id.ts";
import { sendCampaignerMessage } from "../campaigner/send.ts";
import { resolveCampaignerSender } from "../campaigner/sender.ts";
import { replaceTemplateVariables } from "../template-variables.ts";

/**
 * Sends the step's message to the campaigner's WhatsApp group or phone, from
 * a line the automation's tenant (`automationTenantId`) may use.
 */
export async function executeGreenApiToCampaigner(
  supabase: any,
  config: any,
  data: any,
  tenantId: string,
  automationTenantId: string | null,
) {
  const { message_template, send_target, integration_id } = config;
  if (!message_template) {
    throw new Error("תבנית הודעה לא הוגדרה");
  }
  const { data: tenant } = await supabase
    .from("tenants")
    .select("slug")
    .eq("id", tenantId)
    .single();
  const tenantSlug = tenant?.slug;
  const chatId = await resolveCampaignerChatId(supabase, data, send_target);
  const sender = await resolveCampaignerSender(
    supabase,
    integration_id,
    tenantId,
    automationTenantId,
  );
  const message = replaceTemplateVariables(message_template, data, tenantSlug);
  const sendResult = await sendCampaignerMessage(sender, chatId, message);
  await logCampaignerMessage(supabase, {
    tenantId,
    connectionUserId: sender.integration.user_id,
    chatId,
    message,
    sendTarget: send_target,
    sendResult,
  });
  return {
    success: true,
    message_sent: message,
    chat_id: chatId,
    send_target: send_target,
    result: sendResult,
  };
}
