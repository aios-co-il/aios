import {
  claimFacebookLeadWhatsAppSend,
  releaseFacebookLeadWhatsAppSend,
} from "../../_shared/facebook-lead-dedup.ts";
import { recordAutomationStepSend } from "../step-client-send.ts";
import { composeWaMessage } from "./compose-message.ts";
import { resolveWaIntegration } from "./integration.ts";
import { resolveRecipientsToChatIds } from "./recipients.ts";
import { sendWaMessage } from "./send-message.ts";

/**
 * Sends one message to every recipient of the step's `recipients` list. A
 * failed recipient is reported, not thrown; the step fails only when no
 * recipient was sent or skipped.
 */
export async function sendToRecipients(
  supabase: any,
  config: any,
  data: any,
  tenantId: string,
  tenantSlug: string | undefined,
  automationTenantId: string | null,
) {
  const chatIds = await resolveRecipientsToChatIds(
    supabase,
    config.recipients,
    data,
    tenantId,
  );
  if (chatIds.length === 0) {
    throw new Error("לא נמצאו יעדים תקפים לשליחה");
  }
  const line = await resolveWaIntegration(
    supabase,
    config,
    tenantId,
    automationTenantId,
  );
  // One message for all recipients: no per-recipient contact record.
  const message = composeWaMessage(config, data, tenantSlug);

  const results: Array<any> = [];
  for (const chatId of chatIds) {
    try {
      await sendToRecipient(supabase, results, {
        config,
        data,
        tenantId,
        tenantSlug,
        chatId,
        message,
        line,
      });
    } catch (e) {
      results.push({
        chatId,
        status: "failed",
        error: e instanceof Error ? e.message : String(e),
      });
    }
  }
  const sentCount = results.filter((r) => r.status === "sent").length;
  const skippedCount = results.filter((r) => r.status === "skipped").length;
  if (sentCount === 0 && skippedCount === 0) {
    throw new Error(
      `כל ${chatIds.length} היעדים נכשלו: ${JSON.stringify(results)}`,
    );
  }
  return {
    success: true,
    message_sent: message,
    recipients_count: chatIds.length,
    sent_count: sentCount,
    skipped_count: skippedCount,
    results,
  };
}

/**
 * Sends to one chat once per Facebook lead and adds its outcome to
 * `results`. A sent message is reported before it is recorded, so a failed
 * record also adds a failed outcome; any throw gives the lead's send claim
 * back.
 */
async function sendToRecipient(
  supabase: any,
  results: Array<any>,
  send: {
    config: any;
    data: any;
    tenantId: string;
    tenantSlug: string | undefined;
    chatId: string;
    message: string;
    line: Awaited<ReturnType<typeof resolveWaIntegration>>;
  },
) {
  const { config, data, tenantId, chatId, message, line } = send;
  let sendClaimInserted = false;
  if (data?.facebook_leadgen_id) {
    const sendClaim = await claimFacebookLeadWhatsAppSend(supabase, {
      tenantId,
      chatId,
      leadgenId: data.facebook_leadgen_id,
    });
    if (sendClaim.duplicate) {
      results.push({
        chatId,
        status: "skipped",
        result: { skipped: "duplicate_facebook_whatsapp_send" },
      });
      return;
    }
    sendClaimInserted = sendClaim.inserted;
  }
  try {
    const r = await sendWaMessage({
      providerType: line.providerType,
      idInstance: line.idInstance,
      apiTokenInstance: line.apiTokenInstance,
      chatId,
      message,
      config,
      data,
      tenantSlug: send.tenantSlug,
      supabase,
      tenantId,
      gatewaySettings: line.gatewaySettings,
      integrationId: line.integrationId,
    });
    if (r?.skipped) {
      results.push({ chatId, status: "skipped", result: r });
      return;
    }
    results.push({ chatId, status: "sent", result: r });
    await recordAutomationStepSend(supabase, {
      tenantId,
      chatId,
      message,
      provider: line.providerType,
      connectionUserId: line.connectionUserId,
      integrationId: line.integrationId,
      providerResponse: r,
      data,
      recipients: config.recipients,
    });
  } catch (sendErr) {
    if (sendClaimInserted) {
      await releaseFacebookLeadWhatsAppSend(supabase, {
        tenantId,
        chatId,
        leadgenId: data.facebook_leadgen_id,
      });
    }
    throw sendErr;
  }
}
