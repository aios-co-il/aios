// A group message sent by another connected bot number (Manus or Green) never
// wakes Carmen, so two bots in one group do not answer each other.
import type { InboundMessage } from "../message/inbound-message.ts";
import type { WebhookCall } from "../request/webhook-call.ts";

/** True when an incoming group message comes from a connected bot's phone. */
export async function isKnownBotGroupMessage(
  call: WebhookCall,
  message: InboundMessage,
): Promise<boolean> {
  const { isGroup, sourcePhoneNumber, senderData } = message;
  if (!(isGroup && call.isIncoming && sourcePhoneNumber)) {
    return false;
  }
  try {
    const sourceTail = sourcePhoneNumber.slice(-9);
    // tenant-scope: every tenant's connected bot numbers, on purpose: a bot of any tenant can sit in the group.
    const { data: botIntegrations } = await call.supabaseClient
      .from("tenant_integrations")
      .select("id, settings")
      .in("integration_type", ["manus_wa", "green_api"])
      .eq("is_active", true)
      .limit(100);
    const fromBot = (botIntegrations || []).some((row) => {
      const settings = row?.settings;
      const phone =
        typeof settings === "object" &&
        settings !== null &&
        "phone_number" in settings
          ? settings.phone_number
          : "";
      const botPhone = String(phone || "").replace(/\D/g, "");
      return botPhone && botPhone.slice(-9) === sourceTail;
    });
    if (fromBot) {
      console.log(
        "[green-api] skipping Carmen for message sent by another connected bot",
        { group: senderData.chatId, sourceTail },
      );
    }
    return fromBot;
  } catch (err) {
    console.error("[green-api] bot sender check failed:", err);
    return false;
  }
}
