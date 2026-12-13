import { filterPulseRowsByClientIds } from "../../_shared/campaign-pulse.ts";
import type { PulseDeliveryPlan } from "./plan-types.ts";

/** Manual trial: deliver scoped pulse only to campaigners whose name matches. */
export function filterPulsePlansByCampaignerName(
  plans: Array<PulseDeliveryPlan>,
  nameFilter: string,
): Array<PulseDeliveryPlan> {
  const needle = String(nameFilter || "").trim();
  if (!needle) {
    return plans;
  }
  return plans.filter((plan) => {
    if (plan.role !== "campaigner") {
      return false;
    }
    const name = String(plan.name || "").trim();
    return name === needle || name.includes(needle) || needle.includes(name);
  });
}

/** Manual trial: the missing-phone campaigners whose name matches. */
export function filterMissingPhoneCampaignersByName<T extends { name: string }>(
  campaigners: Array<T>,
  nameFilter: string | null | undefined,
): Array<T> {
  const needle = String(nameFilter || "").trim();
  if (!needle) {
    return campaigners;
  }
  return campaigners.filter((row) => {
    const name = String(row.name || "").trim();
    return name === needle || name.includes(needle) || needle.includes(name);
  });
}

/** The snapshots of the plan's clients. */
export function scopeSnapshotsForPlan<T extends { client_id: string }>(
  snapshots: Array<T>,
  plan: PulseDeliveryPlan,
): Array<T> {
  return filterPulseRowsByClientIds(snapshots, plan.clientIds);
}
