import type { CrmWaProvider } from "./crm-whatsapp-sendTypes.ts";

/** Function Name. */
export function functionName(type: CrmWaProvider): string {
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
