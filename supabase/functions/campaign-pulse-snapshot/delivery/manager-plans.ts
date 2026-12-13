import {
  isPulseDeliveryExcludedPhone,
  isPulseDeliveryExcludedRecipient,
} from "../../_shared/campaign-pulse.ts";
import { normalizeNotifyPhone } from "../../_shared/carmen-notify-target.ts";
import type {
  PulseDeliveryPlan,
  SnapshotLike,
  TeamManagerLike,
} from "./plan-types.ts";

/** One plan per team manager with a phone and pulse clients in their agencies. */
export function planTeamManagerPulseDeliveries(
  snapshots: Array<SnapshotLike>,
  managers: Array<TeamManagerLike>,
  tenantSlug?: string | null,
): Array<PulseDeliveryPlan> {
  const plans: Array<PulseDeliveryPlan> = [];
  for (const manager of managers) {
    if (isPulseDeliveryExcludedRecipient(manager.full_name)) {
      continue;
    }
    const phone = normalizeNotifyPhone(manager.phone);
    if (isPulseDeliveryExcludedPhone(phone, tenantSlug)) {
      continue;
    }
    if (!phone || !manager.agency_ids.length) {
      continue;
    }
    const agencySet = new Set(manager.agency_ids);
    const clientIds = snapshots
      .filter((row) => row.agency_id && agencySet.has(row.agency_id))
      .map((row) => row.client_id);
    if (!clientIds.length) {
      continue;
    }
    plans.push({
      key: `manager:${manager.user_id}`,
      role: "team_manager",
      name: manager.full_name || "מנהל צוות",
      phone,
      clientIds,
    });
  }
  return plans;
}

/** Merge plans that share a phone (union client ids). Team-manager scope wins on role label. */
export function mergePulseDeliveryPlans(
  plans: Array<PulseDeliveryPlan>,
): Array<PulseDeliveryPlan> {
  const byPhone = new Map<string, PulseDeliveryPlan>();
  for (const plan of plans) {
    const phone = normalizeNotifyPhone(plan.phone);
    if (!phone) {
      continue;
    }
    const prev = byPhone.get(phone);
    if (!prev) {
      byPhone.set(phone, {
        ...plan,
        phone,
        clientIds: [...new Set(plan.clientIds)],
      });
      continue;
    }
    prev.clientIds = [...new Set([...prev.clientIds, ...plan.clientIds])];
    if (plan.role === "team_manager") {
      prev.role = "team_manager";
    }
    if (!prev.name && plan.name) {
      prev.name = plan.name;
    }
  }
  return Array.from(byPhone.values());
}
