import type { DbClient } from "../_shared/supabase-clients.ts";
import { readNotifyStep } from "./notificationRequest.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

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
    automationId: string;
    tenantId: string;
    connectionUserId: string;
    chatId: string;
    phoneNumber: string;
    isGroup: boolean;
    message: string;
  },
): Promise<boolean> {
  const {
    automationId,
    tenantId,
    connectionUserId,
    chatId,
    phoneNumber,
    isGroup,
    message,
  } = args;

  const { data: steps } = await sb
    .from("automation_flow_steps")
    .select("action_type, configuration, created_at")
    .eq("automation_id", automationId)
    .eq("step_type", "action")
    .in("action_type", [
      "send_manus_message",
      "send_greenapi_message",
      "send_green_api_message",
    ])
    .order("created_at", { ascending: true })
    .limit(1);

  const step = steps?.[0];
  if (!step) {
    return false;
  }

  const cfg = readNotifyStep(step.configuration);
  const integrationId =
    cfg.green_api_integration_id || cfg.integration_id || null;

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

  const body: SendMessageBody = {
    tenantId,
    senderUserId: connectionUserId,
    message,
    sendKind: "staff_alert",
  };
  if (integrationId) {
    body.integrationId = integrationId;
  }
  if (groupId) {
    body.groupId = groupId;
  } else {
    body.phoneNumber = phoneNumber;
  }

  const res = await fetch(`${SUPABASE_URL}/functions/v1/${fnName}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    console.error(
      "[manus-notify] send failed",
      res.status,
      (await res.text().catch(() => "")).slice(0, 300),
    );
    return false;
  }
  return true;
}
