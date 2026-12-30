import { tenantUserAccess } from "../../_shared/auth/tenant-access.ts";
import { FunctionsHttpError } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import type { ToolExecutionContext } from "../tool-context.ts";
import { sendTargetFor } from "../chat-scope/send-target.ts";
import { executeSendAsDavid } from "./send-as-david.ts";
import { sendMessageFiles } from "./send-message-files.ts";

/** Preserves the existing send_message executor and side-effect order. */
export async function executeSendMessage(
  args: SendMessageArgs,
  context: ToolExecutionContext,
) {
  const { supabase, tenantId, accessibleTenantIds, actorUserId, userId } =
    context;

  if (args.contact_type === "group" || args.contact_type === "phone") {
    return executeSendAsDavid(
      { ...args, contact_type: args.contact_type },
      context,
    );
  }

  const files = await sendMessageFiles(supabase, tenantId, args);
  if ("error" in files) {
    return { success: false, error: files.error };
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
    return { success: false, error: "לא נמצא מספר טלפון" };
  }
  const senderUserId = actorUserId || userId;
  if (contactTenantId && contactTenantId !== tenantId) {
    const access = senderUserId
      ? await tenantUserAccess(supabase, contactTenantId, senderUserId)
      : { member: false, superAdmin: false };
    if (!access.member && !access.superAdmin) {
      console.warn("[send_message] shared tenant send requires membership");
      return { success: false, error: "shared_tenant_send_not_authorized" };
    }
  }
  const { error } = await supabase.functions.invoke("send-green-api-message", {
    body: {
      phoneNumber: phone,
      message: args.message_text,
      tenantId: contactTenantId || tenantId,
      senderUserId,
      ...(args.contact_type === "client"
        ? { clientId: args.contact_id }
        : { leadId: args.contact_id }),
    },
  });
  if (error instanceof FunctionsHttpError) {
    throw new Error(await error.context.text());
  }
  if (error) {
    throw error;
  }
  return { sent_to: contactName, phone };
}

type SendMessageArgs = {
  contact_type: "lead" | "client" | "group" | "phone";
  contact_id: string;
  message_text: string;
  /** Paths from get_file_upload_links, sent after the text; group and phone only. */
  files?: unknown;
};
