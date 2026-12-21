import type { Tables } from "../_shared/database.types.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import { readNotifyStep } from "./notificationRequest.ts";

type SendMessageBody = {
  tenantId: string;
  senderUserId: string;
  message: string;
  integrationId?: string;
  sendKind: "staff_alert";
  groupId?: string;
  phoneNumber?: string;
};

/** Send a notification through the configured action step. */
export async function sendViaActionStep(
  sb: DbClient,
  args: {
    step: Pick<
      Tables<"automation_flow_steps">,
      "action_type" | "configuration"
    >;
    tenantId: string;
    connectionUserId: string;
    chatId: string;
    phoneNumber: string;
    isGroup: boolean;
    message: string;
  },
): Promise<boolean> {
  const {
    step,
    tenantId,
    connectionUserId,
    chatId,
    phoneNumber,
    isGroup,
    message,
  } = args;

  const cfg = readNotifyStep(step.configuration);
  if (!cfg) {
    return false;
  }

  const { integrationId } = cfg;

  let groupId: string | null = null;
  if (isGroup && chatId) {
    const { data: g } = await sb
      .from("whatsapp_groups")
      .select("id")
      .eq("tenant_id", tenantId)
      .eq("group_chat_id", chatId)
      .maybeSingle();
    groupId = g?.id || null;
    if (!groupId) {
      return false;
    }
  }

  const fnName =
    step.action_type === "send_manus_message"
      ? "send-manus-wa-message"
      : "send-green-api-message";

  const payload: SendMessageBody = {
    tenantId,
    senderUserId: connectionUserId,
    message,
    sendKind: "staff_alert",
  };
  if (integrationId) {
    payload.integrationId = integrationId;
  }
  if (groupId) {
    payload.groupId = groupId;
  } else {
    payload.phoneNumber = phoneNumber;
  }

  const { error } = await sb.functions.invoke(fnName, { body: payload });
  if (error) {
    console.error("[manus-notify] send failed", error.message);
    return false;
  }

  return true;
}
