import { skipToken, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** Count leads with a phone and no subscriber, and leads marked as sync conflicts. */
async function countLeadsToSync(tenantId: string) {
  const { count, error } = await supabase
    .from("leads")
    .select("id", { count: "exact", head: true })
    .eq("tenant_id", tenantId)
    .is("manychat_subscriber_id", null)
    .not("phone", "is", null);
  const { count: conflictCount } = await supabase
    .from("leads")
    .select("id", { count: "exact", head: true })
    .eq("tenant_id", tenantId)
    .eq("manychat_subscriber_id", "SYNC_CONFLICT");
  if (error) {
    throw error;
  }
  return { count: count || 0, conflicts: conflictCount || 0 };
}

/** Leads waiting for a ManyChat subscriber, and conflicts. */
export function useLeadsToSync(
  tenantId: string | null | undefined,
  isActive: boolean,
) {
  return useQuery({
    queryKey: ["leads-to-sync", tenantId],
    queryFn:
      tenantId && isActive ? () => countLeadsToSync(tenantId) : skipToken,
  });
}
