import type { DbClient } from "../../supabase-clients.ts";
import { rememberWhatsAppOutboundEcho } from "../../whatsapp-channel/outbound.ts";
import { replyDestinationIsConsistent } from "../../carmen-session-identity.ts";
import { readCarmenConfig } from "../../carmen-config.ts";

type ActionStepSendBody = {
  tenantId: string;
  senderUserId: string | null;
  message: string;
  integrationId?: string;
  sendKind: "carmen" | "staff_alert";
  sendRef?: string;
  groupId?: string;
  phoneNumber?: string;
};

/**
 * Look up the first send action step of a Carmen automation and dispatch the reply through it
 * (Manus or Green API), regardless of which webhook received the inbound message.
 * Returns true when delivery succeeded via the action step; false if no action step is configured,
 * the send failed or the client send guard refused it. There is no fallback: nothing else sends.
 * The send is stamped send_kind "carmen": the chat_messages trigger logs it on the client card
 * only in a group that belongs to one client. Notifications to team members pass "staff_alert"
 * and are never logged.
 */
export async function sendCarmenReplyViaActionStep(args: {
  supabase: DbClient;
  automationId: string;
  tenantId: string;
  connectionUserId: string | null;
  chatId: string;
  phoneNumber: string;
  isGroup: boolean;
  message: string;
  sendKind?: "carmen" | "staff_alert";
  /**
   * The guard's proof for a Carmen send: the phone of the staff member she is
   * answering in this chat (client-send/carmen-proof.ts). Without it, a send
   * to a client-side chat is refused.
   */
  sendRef?: string | null;
}): Promise<boolean> {
  const {
    supabase,
    automationId,
    tenantId,
    connectionUserId,
    chatId,
    phoneNumber,
    isGroup,
    message,
    sendKind = "carmen",
    sendRef = null,
  } = args;

  if (!replyDestinationIsConsistent({ chatId, isGroup })) {
    console.error("[carmen-route] refusing send: chat_id / isGroup mismatch", {
      chatId,
      isGroup,
      automationId,
    });
    return false;
  }

  const { data: steps } = await supabase
    .from("automation_flow_steps")
    .select("action_type, configuration, created_at")
    .eq("automation_id", automationId)
    .eq("step_type", "action")
    .in("action_type", [
      "send_manus_message",
      "send_greenapi_message",
      "send_green_api_message",
      "send_meta_whatsapp_message",
    ])
    .order("created_at", { ascending: true })
    .limit(1);
  const step = steps?.[0];
  if (!step) {
    return false;
  }

  const isMeta = step.action_type === "send_meta_whatsapp_message";
  // Meta's Cloud API has no group messaging at all, so a Carmen line running on it
  // can only ever answer 1:1.
  if (isMeta && isGroup) {
    console.warn(
      "[carmen-route] Meta WhatsApp cannot send to groups, skipping action step",
    );
    return false;
  }

  const cfg = readCarmenConfig(step.configuration);
  const integrationId =
    (isMeta
      ? cfg.meta_whatsapp_integration_id
      : cfg.green_api_integration_id) ||
    cfg.integration_id ||
    null;

  // Resolve group UUID (whatsapp_groups.id) when sending to a group.
  let groupId: string | null = null;
  if (isGroup && chatId) {
    const { data: g } = await supabase
      .from("whatsapp_groups")
      .select("id")
      .eq("tenant_id", tenantId)
      .eq("group_chat_id", chatId)
      .maybeSingle();
    groupId = g?.id || null;
    if (!groupId) {
      console.warn(
        "[carmen-route] group_chat_id not found in whatsapp_groups, falling back",
        { chatId },
      );
      return false;
    }
  }

  const fnName = isMeta
    ? "send-meta-whatsapp-message"
    : step.action_type === "send_manus_message"
      ? "send-manus-wa-message"
      : "send-green-api-message";
  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

  const body: ActionStepSendBody = {
    tenantId,
    senderUserId: connectionUserId,
    message,
    sendKind,
  };
  if (sendRef) {
    body.sendRef = sendRef;
  }
  if (integrationId) {
    body.integrationId = integrationId;
  }
  if (groupId) {
    body.groupId = groupId;
  } else {
    body.phoneNumber = phoneNumber;
  }

  rememberWhatsAppOutboundEcho({ tenantId, chatKey: chatId, message });
  try {
    console.log("[carmen-route] dispatch via", fnName, {
      automationId,
      integrationId,
      groupId,
      phoneNumber,
      isGroup,
    });
    const res = await fetch(`${supabaseUrl}/functions/v1/${fnName}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${serviceKey}`,
      },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => "");
      console.error("[carmen-route] action-step send failed", {
        status: res.status,
        body: txt.slice(0, 300),
      });
      return false;
    }
    return true;
  } catch (err) {
    console.error("[carmen-route] action-step send error", String(err));
    return false;
  }
}
