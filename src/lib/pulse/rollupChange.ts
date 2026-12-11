import type { PulseCampaignGoalRow } from "@/lib/pulseCampaignGoals";
import type { PulsePlatform } from "@functions/_shared/pulse/platforms.ts";
import type { PulseSnapshotRow } from "./types";

/** The latest campaign change, or the snapshot's Meta change when that is later. */
export function latestCampaignChange(
  campaigns: Array<PulseCampaignGoalRow>,
  platform: PulsePlatform,
  snapshot: PulseSnapshotRow | null,
): string | null {
  const campaignTouches = campaigns
    .map((row) => row.last_change_at)
    .filter((value): value is string => !!value);
  const latest = campaignTouches.sort().at(-1) ?? null;
  const metaChange = snapshot?.last_meta_change_at;
  if (platform === "meta" && metaChange && (!latest || metaChange > latest)) {
    return metaChange;
  }
  return latest;
}

/** The snapshot's last Meta change, shown on Meta rows only. */
export function metaChangeFields(
  platform: PulsePlatform,
  snapshot: PulseSnapshotRow | null,
  lastCampaignChangeAt: string | null,
) {
  const isMeta = platform === "meta";
  return {
    last_meta_change_at: isMeta
      ? (snapshot?.last_meta_change_at ?? null)
      : null,
    last_meta_change_type: isMeta
      ? (snapshot?.last_meta_change_type ?? null)
      : null,
    last_meta_change_actor: isMeta
      ? (snapshot?.last_meta_change_actor ?? null)
      : null,
    last_meta_change_object: isMeta
      ? (snapshot?.last_meta_change_object ?? null)
      : null,
    meta_change_availability: isMeta
      ? (snapshot?.meta_change_availability ?? null)
      : lastCampaignChangeAt
        ? "available"
        : "not_applicable",
  };
}
