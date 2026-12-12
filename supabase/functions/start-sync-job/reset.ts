// Clears the tenant's ManyChat subscriber markers before a fresh sync.
import type { StartClient } from "./caller.ts";

/**
 * Sets manychat_subscriber_id to null on the tenant's leads that have none,
 * a SYNC_CONFLICT or a NEEDS_MANUAL_LINK marker, so the sync retries them.
 */
export async function resetSubscriberMarkers(
  supabase: StartClient,
  tenantId: string,
): Promise<void> {
  await supabase
    .from("leads")
    .update({ manychat_subscriber_id: null })
    .eq("tenant_id", tenantId)
    .is("manychat_subscriber_id", null);

  for (const marker of ["SYNC_CONFLICT", "NEEDS_MANUAL_LINK"]) {
    await supabase
      .from("leads")
      .update({ manychat_subscriber_id: null })
      .eq("tenant_id", tenantId)
      .eq("manychat_subscriber_id", marker);
  }
}
