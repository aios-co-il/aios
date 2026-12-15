// account_update: Meta reports a WABA event. PARTNER_REMOVED and
// ACCOUNT_OFFBOARDED deactivate the affected lines; every event is recorded
// in their settings.
import type { DbClient } from "../../_shared/supabase-clients.ts";
import { digitsOnly } from "../../_shared/meta-whatsapp.ts";
import { linesForWaba } from "../line-lookup.ts";
import type { ChangeValue, LineSettings } from "../request/line-change.ts";
import type { WebhookSource } from "../signature.ts";

/** Records the event on the WABA's lines (only the named number's, if any). */
export async function accountUpdate(
  admin: DbClient,
  source: WebhookSource,
  wabaId: string,
  value: ChangeValue,
): Promise<void> {
  const disconnected = ["PARTNER_REMOVED", "ACCOUNT_OFFBOARDED"].includes(
    String(value.event ?? ""),
  );
  const sourceIntegrations = await linesForWaba(admin, source, wabaId);
  const eventPhone = digitsOnly(value.phone_number);
  const affectedIntegrations = eventPhone
    ? sourceIntegrations.filter(
        (row) =>
          digitsOnly(
            (row.settings as LineSettings | null)?.display_phone_number,
          ) === eventPhone,
      )
    : sourceIntegrations;

  for (const row of affectedIntegrations) {
    const rowSettings = (row.settings ?? {}) as LineSettings;
    const { error: updateError } = await admin
      .from("tenant_integrations")
      .update({
        ...(disconnected ? { is_active: false } : {}),
        settings: {
          ...rowSettings,
          account_update_event: value.event ?? null,
          account_update_at: new Date().toISOString(),
          ...(disconnected
            ? {
                disconnected_at: new Date().toISOString(),
                disconnection_info: value.disconnection_info ?? null,
              }
            : {}),
        },
      })
      .eq("id", row.id);
    if (updateError) {
      throw updateError;
    }
  }
}
