import {
  claimFacebookLeadWhatsAppSend,
  claimIdenticalWhatsAppSend,
  releaseFacebookLeadWhatsAppSend,
} from "../../_shared/facebook-lead-dedup.ts";
import { recordAutomationStepSend } from "../step-client-send.ts";
import { composeWaMessage } from "../whatsapp/compose-message.ts";
import { sendToRecipients } from "../whatsapp/multi-recipient.ts";
import { resolveSingleChat } from "../whatsapp/single-chat-id.ts";
import {
  manusGatewayBase,
  sendSingleMessage,
} from "../whatsapp/single-send.ts";
import { resolveSingleSender } from "../whatsapp/single-sender.ts";

/**
 * Sends a Green API or Manus WhatsApp step: to its recipients list when it
 * has one, else to one chat, at most once per Facebook lead and never the
 * same text twice to one chat. A line the step names must be usable by the
 * automation's tenant (`automationTenantId`, from the automations row).
 */
export async function executeGreenApiMessage(
  supabase: any,
  config: any,
  data: any,
  tenantId: string,
  automationTenantId: string | null,
) {
  if (!config.message_template) {
    throw new Error("תבנית הודעה לא הוגדרה");
  }
  const { data: tenant } = await supabase
    .from("tenants")
    .select("slug")
    .eq("id", tenantId)
    .single();
  const tenantSlug = tenant?.slug;
  if (Array.isArray(config.recipients) && config.recipients.length > 0) {
    return await sendToRecipients(
      supabase,
      config,
      data,
      tenantId,
      tenantSlug,
      automationTenantId,
    );
  }

  const { chatId, contactRecord } = await resolveSingleChat(
    supabase,
    config,
    data,
    tenantId,
  );
  const sender = await resolveSingleSender(
    supabase,
    config,
    tenantId,
    automationTenantId,
  );
  if (sender.providerType === "manus_wa") {
    // A refused line must not leave a send claim behind.
    manusGatewayBase(sender);
  }
  const vars = { ...data, ...contactRecord };
  const message = composeWaMessage(config, vars, tenantSlug);
  const duplicate = await claimSingleSend(supabase, {
    tenantId,
    chatId,
    message,
    leadgenId: data?.facebook_leadgen_id,
  });
  if (duplicate.skipped) {
    return {
      success: true,
      skipped: duplicate.skipped,
      message_sent: message,
      chat_id: chatId,
    };
  }

  let sent;
  try {
    sent = await sendSingleMessage({
      sender,
      chatId,
      message,
      config,
      vars,
      tenantSlug,
    });
  } catch (sendErr) {
    if (duplicate.facebookClaimInserted) {
      await releaseFacebookLeadWhatsAppSend(supabase, {
        tenantId,
        chatId,
        leadgenId: data.facebook_leadgen_id,
      });
    }
    throw sendErr;
  }

  await recordAutomationStepSend(supabase, {
    tenantId,
    chatId,
    message,
    provider: sender.providerType,
    connectionUserId: sender.integration?.user_id ?? null,
    integrationId: sender.integration?.id ?? null,
    providerResponse: sent.sendResult,
    data,
    contact: contactRecord,
  });
  return {
    success: true,
    message_sent: message,
    chat_id: chatId,
    result: sent.sendResult,
    media_result: sent.mediaResult,
  };
}

/**
 * Claims the send for the Facebook lead, then for this exact text in this
 * chat. A duplicate names why it is skipped; a lead claim already taken is
 * kept when the text is the duplicate.
 */
async function claimSingleSend(
  supabase: any,
  claim: { tenantId: string; chatId: string; message: string; leadgenId: any },
): Promise<{ skipped?: string; facebookClaimInserted: boolean }> {
  const { tenantId, chatId, message, leadgenId } = claim;
  let facebookClaimInserted = false;
  if (leadgenId) {
    const sendClaim = await claimFacebookLeadWhatsAppSend(supabase, {
      tenantId,
      chatId,
      leadgenId,
    });
    if (sendClaim.duplicate) {
      return {
        skipped: "duplicate_facebook_whatsapp_send",
        facebookClaimInserted,
      };
    }
    facebookClaimInserted = sendClaim.inserted;
  }
  const bodyClaim = await claimIdenticalWhatsAppSend(supabase, {
    tenantId,
    chatId,
    message,
    leadgenId,
  });
  if (bodyClaim.duplicate) {
    return { skipped: "duplicate_identical_whatsapp", facebookClaimInserted };
  }
  return { facebookClaimInserted };
}
