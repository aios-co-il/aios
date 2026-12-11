// A Meta number is matched to a tenant's client, else lead, by the phone
// digits it ends with.
import type { DbClient } from "../../_shared/supabase-clients.ts";

export type MatchedContact = { clientId: string | null; leadId: string | null };

/**
 * The tenant's client, else lead, whose phone contains `suffix`. With
 * `throwOnError`, a failed read throws; otherwise it counts as no match.
 */
export async function matchContact(
  admin: DbClient,
  tenantId: string,
  suffix: string,
  throwOnError = true,
): Promise<MatchedContact> {
  if (!suffix) {
    return { clientId: null, leadId: null };
  }
  const { data: client, error: clientError } = await admin
    .from("clients")
    .select("id")
    .eq("tenant_id", tenantId)
    .ilike("phone", `%${suffix}%`)
    .limit(1)
    .maybeSingle();
  if (clientError && throwOnError) {
    throw clientError;
  }
  if (client?.id) {
    return { clientId: client.id, leadId: null };
  }
  const { data: lead, error: leadError } = await admin
    .from("leads")
    .select("id")
    .eq("tenant_id", tenantId)
    .ilike("phone", `%${suffix}%`)
    .limit(1)
    .maybeSingle();
  if (leadError && throwOnError) {
    throw leadError;
  }
  return { clientId: null, leadId: lead?.id ?? null };
}
