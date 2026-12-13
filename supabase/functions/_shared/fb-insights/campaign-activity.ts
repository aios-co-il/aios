import type { LastMetaActivity } from "./lastActivity.ts";
import type { CampaignStatus } from "./types.ts";

export function latestCampaignUpdatedTime(
  campaigns: Record<string, CampaignStatus> | Array<CampaignStatus> = {},
): string | null {
  const list = Array.isArray(campaigns) ? campaigns : Object.values(campaigns);
  const times = list
    .map((campaign) => campaign?.updated_time)
    .filter(Boolean) as Array<string>;
  return times.sort().at(-1) || null;
}

export function cachedLastMetaActivity(
  settings: Record<string, unknown> | null | undefined,
): LastMetaActivity | null {
  const cached = settings?.last_meta_activity;
  if (!cached || typeof cached !== "object") {
    return null;
  }
  const activity = cached as LastMetaActivity;
  if (!activity.at && !activity.availability) {
    return null;
  }
  return activity;
}
