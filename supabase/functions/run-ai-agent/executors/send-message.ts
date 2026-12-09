import { tenantUserAccess } from "../../_shared/auth/tenant-access.ts";
import { FunctionsHttpError } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import type { ToolExecutionContext } from "../tool-context.ts";
import { groupTargetFor, sendTargetFor } from "../chat-scope/send-target.ts";

/** A phone typed as digits with the usual separators; 9 to 15 digits. */
const PHONE_PATTERN = /^\+?[\d\s\-()]{9,22}$/;

/** What send-green-api-message gets besides the text and the sender. */
type Recipient = {
  fields: Record<string, string>;
  /** The tenant whose member must be the sender. */
  tenantId: string;
  result: Record<string, string | null>;
};

type RecipientOrError = Recipient | { error: string };

/**
 * Sends a WhatsApp message through send-green-api-message as the verified
 * actor: to a lead or client by id, to an unblocked WhatsApp group by its
 * whatsapp_groups id, or to a free phone number. The caller's own approval
 * rules (risk class external_send) gate every use.
 */
export async function executeSendMessage(
  args: SendMessageArgs,
  context: ToolExecutionContext,
) {
  const { supabase, tenantId, actorUserId, userId } = context;

  const recipient = await recipientFor(args, context);
  if ("error" in recipient) {
    return { success: false, error: recipient.error };
  }
  const senderUserId = actorUserId || userId;
  if (recipient.tenantId !== tenantId) {
    const access = senderUserId
      ? await tenantUserAccess(supabase, recipient.tenantId, senderUserId)
      : { member: false, superAdmin: false };
    if (!access.member && !access.superAdmin) {
      console.warn("[send_message] shared tenant send requires membership");
      return { success: false, error: "shared_tenant_send_not_authorized" };
    }
  }
  const { error } = await supabase.functions.invoke("send-green-api-message", {
    body: {
      ...recipient.fields,
      message: args.message_text,
      tenantId: recipient.tenantId,
      senderUserId,
    },
  });
  if (error instanceof FunctionsHttpError) {
    throw new Error(await error.context.text());
  }
  if (error) {
    throw error;
  }
  return recipient.result;
}

/** The send's recipient for the contact type, or why there is none. */
async function recipientFor(
  args: SendMessageArgs,
  context: ToolExecutionContext,
): Promise<RecipientOrError> {
  const { supabase, tenantId, accessibleTenantIds } = context;

  if (args.contact_type === "phone") {
    const phone = String(args.contact_id || "").trim();
    if (!PHONE_PATTERN.test(phone)) {
      console.warn("[send_message] refused a malformed phone number");
      return { error: "מספר טלפון לא תקין" };
    }
    return {
      fields: { phoneNumber: phone },
      tenantId,
      result: { sent_to: phone, phone },
    };
  }
  if (args.contact_type === "group") {
    const group = await groupTargetFor(
      supabase,
      args.contact_id,
      accessibleTenantIds,
    );
    if (!group) {
      return { error: "הקבוצה לא נמצאה או חסומה. אפשר list_wa_groups" };
    }
    return {
      fields: { groupId: group.groupId },
      tenantId: group.tenantId,
      result: {
        sent_to: group.groupName ?? group.groupId,
        group_id: group.groupId,
      },
    };
  }

  const {
    phone,
    contactName,
    tenantId: contactTenantId,
  } = await sendTargetFor(
    supabase,
    args.contact_type,
    args.contact_id,
    accessibleTenantIds,
  );
  if (!phone) {
    return { error: "לא נמצא מספר טלפון" };
  }
  return {
    fields: {
      phoneNumber: phone,
      ...(args.contact_type === "client"
        ? { clientId: args.contact_id }
        : { leadId: args.contact_id }),
    },
    tenantId: contactTenantId || tenantId,
    result: { sent_to: contactName, phone },
  };
}

type SendMessageArgs = {
  contact_type: "lead" | "client" | "group" | "phone";
  contact_id: string;
  message_text: string;
};
