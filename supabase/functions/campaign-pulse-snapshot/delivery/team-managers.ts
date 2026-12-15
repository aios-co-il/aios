/* eslint-disable @typescript-eslint/no-explicit-any */
import { planTeamManagerPulseDeliveries } from "./manager-plans.ts";
import type { PulseDeliveryPlan } from "./plan-types.ts";

/** Plans for the org's team managers, from their profiles and managed agencies. */
export async function loadTeamManagerDeliveryPlans(
  supabase: any,
  tenantId: string,
  tenantSlug: string,
  snapshots: Array<{ client_id: string; agency_id?: string | null }>,
): Promise<Array<PulseDeliveryPlan>> {
  const { data: roles } = await supabase
    .from("user_roles")
    .select("user_id")
    .eq("tenant_id", tenantId)
    .eq("role", "team_manager");
  const userIds = Array.from(
    new Set((roles || []).map((row: any) => row.user_id).filter(Boolean)),
  );
  if (!userIds.length) {
    return [];
  }

  const [{ data: profiles }, { data: managed }] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name, campaigner_id, campaigners ( phone )")
      .in("id", userIds),
    supabase
      .from("user_managed_agencies")
      .select("user_id, agency_id")
      .in("user_id", userIds),
  ]);

  const agenciesByUser = new Map<string, Array<string>>();
  for (const row of managed || []) {
    if (!row.user_id || !row.agency_id) {
      continue;
    }
    agenciesByUser.set(row.user_id, [
      ...(agenciesByUser.get(row.user_id) || []),
      row.agency_id,
    ]);
  }

  return planTeamManagerPulseDeliveries(
    snapshots,
    (profiles || []).map((profile: any) => ({
      user_id: profile.id,
      full_name: profile.full_name,
      phone: profile.campaigners?.phone || null,
      agency_ids: agenciesByUser.get(profile.id) || [],
    })),
    tenantSlug,
  );
}
