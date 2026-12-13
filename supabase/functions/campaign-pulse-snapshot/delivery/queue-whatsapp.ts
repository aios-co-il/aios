/* eslint-disable @typescript-eslint/no-explicit-any */
import { isPulseDeliveryExcludedPhone } from "../../_shared/campaign-pulse.ts";

/** Queues one pulse WhatsApp unless the phone is excluded; true when queued. */
export async function queuePulseWhatsApp(
  supabase: any,
  tenantId: string,
  tenantSlug: string,
  message: string,
  chatId: string | null,
): Promise<boolean> {
  if (isPulseDeliveryExcludedPhone(chatId, tenantSlug)) {
    return false;
  }
  const delivery = await supabase.rpc("claude_notify_david", {
    p_message: message,
    p_tenant: tenantId,
    p_chat_id: chatId,
  });
  return !delivery.error && delivery.data?.queued === true;
}
