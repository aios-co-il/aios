/** Tags the subscriber in ManyChat and saves its id on the lead. */
import type { SyncClient } from "./caller.ts";
import { safeJson } from "./manychat-lookup.ts";

/** Adds the tag (its failure is ignored), then stores the subscriber id. */
export async function tagAndSaveLead(
  supabase: SyncClient,
  apiKey: string,
  leadId: string,
  subscriberId: string,
  tagId: number,
): Promise<void> {
  const tagRes = await fetch("https://api.manychat.com/fb/subscriber/addTag", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ subscriber_id: subscriberId, tag_id: tagId }),
  });
  // A failed tag still keeps the subscriber id below.
  await safeJson(tagRes);
  const { error: updateError } = await supabase
    .from("leads")
    .update({ manychat_subscriber_id: subscriberId })
    .eq("id", leadId);
  if (updateError) {
    console.error(`Failed to update lead ${leadId}:`, updateError);
  }
}
