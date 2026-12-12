/**
 * Finishes a synced lead: the phone_number custom field for later lookups
 * (when the account has one), the tag, then the subscriber id on the lead.
 */
import type { SyncClient } from "./caller.ts";
import type { SyncLead } from "./lead-counts.ts";
import { safeJson, setCustomField } from "./manychat-api.ts";
import { formatPhoneForManyChat } from "./phone.ts";

/** Sets the field, adds the tag and stores the subscriber id; failures are ignored. */
export async function tagAndSaveLead(
  supabase: SyncClient,
  apiKey: string,
  lead: SyncLead,
  subscriberId: string,
  ids: { phoneFieldId: number | null; tagId: number },
): Promise<void> {
  if (ids.phoneFieldId) {
    await setCustomField(
      apiKey,
      subscriberId,
      ids.phoneFieldId,
      `+${formatPhoneForManyChat(lead.phone)}`,
    );
  }
  const tagRes = await fetch("https://api.manychat.com/fb/subscriber/addTag", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ subscriber_id: subscriberId, tag_id: ids.tagId }),
  });
  await safeJson(tagRes);
  await supabase
    .from("leads")
    .update({ manychat_subscriber_id: subscriberId })
    .eq("id", lead.id);
}
