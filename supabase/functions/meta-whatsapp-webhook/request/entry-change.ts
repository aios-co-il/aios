// One change of a delivery: account updates name the WABA; every other field
// names one of its numbers, whose connected line it is applied to.
import type { DbClient } from "../../_shared/supabase-clients.ts";
import { accountUpdate } from "../changes/account-update.ts";
import { applyDeliveryStatuses } from "../changes/delivery-status.ts";
import { recordContactsSync, recordHistorySync } from "../changes/line-sync.ts";
import { lineForNumber } from "../line-lookup.ts";
import { storeMessages } from "../messages/store-messages.ts";
import type { WebhookSource } from "../signature.ts";
import type { ChangeValue, LineChange, LineSettings } from "./line-change.ts";

/** Applies one change; returns how many messages it stored. */
export async function handleEntryChange(
  admin: DbClient,
  source: WebhookSource,
  wabaId: string | undefined,
  { field, value }: { field: string; value: ChangeValue },
): Promise<number> {
  if (field === "account_update") {
    await accountUpdate(admin, source, String(wabaId), value);
    return 0;
  }

  const phoneNumberId = String(value.metadata?.phone_number_id ?? "");
  if (!phoneNumberId) {
    return 0;
  }

  const integration = await lineForNumber(admin, source, phoneNumberId);
  if (!integration) {
    console.warn(
      "No active Meta WhatsApp integration for phone_number_id",
      phoneNumberId,
    );
    return 0;
  }
  const change: LineChange = {
    admin,
    source,
    wabaId,
    field,
    value,
    integration,
    settings: (integration.settings ?? {}) as LineSettings,
    phoneNumberId,
  };

  if (field === "smb_app_state_sync") {
    await recordContactsSync(change);
    return 0;
  }

  await applyDeliveryStatuses(change);
  const processed = await storeMessages(change);
  if (field === "history") {
    await recordHistorySync(change);
  }
  return processed;
}
