import {
  isPulseDeliveryExcludedPhone,
  isPulseDeliveryExcludedRecipient,
} from "../../_shared/campaign-pulse.ts";
import { normalizeNotifyPhone } from "../../_shared/carmen-notify-target.ts";
import type {
  CampaignerLike,
  ClientTeamLink,
  PulseCampaignerMissingPhone,
  PulseDeliveryPlan,
  SnapshotLike,
} from "./plan-types.ts";

/** Campaigners assigned pulse clients but missing a WhatsApp phone. */
export function findCampaignersMissingPulsePhone(
  snapshots: Array<SnapshotLike>,
  links: Array<ClientTeamLink>,
  campaigners: Array<CampaignerLike>,
  tenantSlug?: string | null,
): Array<PulseCampaignerMissingPhone> {
  const clientsByCampaigner = pulseClientsByCampaigner(snapshots, links);
  const missing: Array<PulseCampaignerMissingPhone> = [];
  for (const campaigner of campaigners) {
    if (isPulseDeliveryExcludedRecipient(campaigner.full_name)) {
      continue;
    }
    const clientIds = clientsByCampaigner.get(campaigner.id);
    if (!clientIds?.size) {
      continue;
    }
    const phone = normalizeNotifyPhone(campaigner.phone);
    if (isPulseDeliveryExcludedPhone(phone, tenantSlug)) {
      continue;
    }
    if (phone) {
      continue;
    }
    missing.push({
      campaignerId: campaigner.id,
      name: campaigner.full_name || "קמפיינר",
      clientCount: clientIds.size,
    });
  }
  return missing;
}

/** One plan per campaigner with a phone and clients in this pulse. */
export function planCampaignerPulseDeliveries(
  snapshots: Array<SnapshotLike>,
  links: Array<ClientTeamLink>,
  campaigners: Array<CampaignerLike>,
  tenantSlug?: string | null,
): Array<PulseDeliveryPlan> {
  const clientsByCampaigner = pulseClientsByCampaigner(snapshots, links);
  const plans: Array<PulseDeliveryPlan> = [];
  for (const campaigner of campaigners) {
    if (isPulseDeliveryExcludedRecipient(campaigner.full_name)) {
      continue;
    }
    const phone = normalizeNotifyPhone(campaigner.phone);
    if (isPulseDeliveryExcludedPhone(phone, tenantSlug)) {
      continue;
    }
    const clientIds = Array.from(clientsByCampaigner.get(campaigner.id) || []);
    if (!phone || !clientIds.length) {
      continue;
    }
    plans.push({
      key: `campaigner:${campaigner.id}`,
      role: "campaigner",
      name: campaigner.full_name || "קמפיינר",
      phone,
      clientIds,
    });
  }
  return plans;
}

/** Each campaigner's client_team clients that are in this pulse. */
function pulseClientsByCampaigner(
  snapshots: Array<SnapshotLike>,
  links: Array<ClientTeamLink>,
): Map<string, Set<string>> {
  const snapshotClientIds = new Set(snapshots.map((row) => row.client_id));
  const clientsByCampaigner = new Map<string, Set<string>>();
  for (const link of links) {
    if (!snapshotClientIds.has(link.client_id)) {
      continue;
    }
    const set =
      clientsByCampaigner.get(link.campaigner_id) || new Set<string>();
    set.add(link.client_id);
    clientsByCampaigner.set(link.campaigner_id, set);
  }
  return clientsByCampaigner;
}
