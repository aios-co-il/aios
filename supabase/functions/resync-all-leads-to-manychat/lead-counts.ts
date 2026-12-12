/**
 * The tenant's leads still to sync (a phone, no subscriber id) and those
 * marked SYNC_CONFLICT, the one lead the next call syncs, and the reset that
 * clears every subscriber id of the tenant.
 */
import type { SyncClient } from "./caller.ts";

export type SyncLead = {
  id: string;
  contact_name: string | null;
  phone: string;
  email: string | null;
  company_name: string | null;
};

/** The next lead to sync, as the leads query answered it. */
export async function nextLead(supabase: SyncClient, tenantId: string) {
  const { data, error } = await supabase
    .from("leads")
    .select("id, contact_name, phone, email, company_name")
    .eq("tenant_id", tenantId)
    .is("manychat_subscriber_id", null)
    .not("phone", "is", null)
    .limit(1);
  return { leads: data as Array<SyncLead> | null, leadsError: error };
}

/** How many leads still wait for a subscriber id. */
export async function remainingLeads(
  supabase: SyncClient,
  tenantId: string,
): Promise<number | null> {
  const { count } = await supabase
    .from("leads")
    .select("id", { count: "exact", head: true })
    .eq("tenant_id", tenantId)
    .is("manychat_subscriber_id", null)
    .not("phone", "is", null);
  return count;
}

/** How many leads are marked SYNC_CONFLICT. */
export async function conflictLeads(
  supabase: SyncClient,
  tenantId: string,
): Promise<number | null> {
  const { count } = await supabase
    .from("leads")
    .select("id", { count: "exact", head: true })
    .eq("tenant_id", tenantId)
    .eq("manychat_subscriber_id", "SYNC_CONFLICT");
  return count;
}

/** Clears the subscriber id of every lead of the tenant; a failure is logged. */
export async function resetSubscriberIds(
  supabase: SyncClient,
  tenantId: string,
): Promise<void> {
  const { error: resetError } = await supabase
    .from("leads")
    .update({ manychat_subscriber_id: null })
    .eq("tenant_id", tenantId);
  if (resetError) {
    console.error("Reset error:", resetError);
  }
}
