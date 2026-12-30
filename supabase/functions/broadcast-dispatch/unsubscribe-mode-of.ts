// The mode a tenant's WhatsApp mailings offer to unsubscribe in; looked up
// once per broadcast.
import {
  parseWhatsappUnsubscribeMode,
  WHATSAPP_UNSUBSCRIBE_SETTING_KEY,
  type WhatsappUnsubscribeMode,
} from "../_shared/broadcast/unsubscribe-mode.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";

/** The tenant's mode; a failed read keeps the link, so a way out is always offered. */
export async function whatsappUnsubscribeModeOf(
  db: DbClient,
  tenantId: string,
): Promise<WhatsappUnsubscribeMode> {
  const { data, error } = await db
    .from("tenant_settings")
    .select("setting_value")
    .eq("tenant_id", tenantId)
    .eq("setting_key", WHATSAPP_UNSUBSCRIBE_SETTING_KEY)
    .maybeSingle();
  if (error) {
    console.error(
      "[broadcast-dispatch] whatsapp unsubscribe mode lookup failed",
      {
        tenantId,
        error,
      },
    );
  }
  return parseWhatsappUnsubscribeMode(data?.setting_value);
}
