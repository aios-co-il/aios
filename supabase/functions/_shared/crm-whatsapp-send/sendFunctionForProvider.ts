import type { CrmWaProvider } from "./types.ts";

/** The existing send endpoint for the selected WhatsApp provider. */
export function sendFunctionForProvider(type: CrmWaProvider): string {
  if (type === "manus_wa") {
    return "send-manus-wa-message";
  }
  if (type === "meta_whatsapp") {
    return "send-meta-whatsapp-message";
  }
  if (type === "manychat") {
    return "send-chat-message";
  }
  return "send-green-api-message";
}
