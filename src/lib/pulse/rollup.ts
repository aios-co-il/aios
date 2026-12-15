import type { PulseCampaignGoalRow } from "@/lib/pulseCampaignGoals";
import type { PulsePlatform } from "@functions/_shared/pulse/platforms.ts";
import { buildGoalRollup } from "./rollupRow";
import { PULSE_STATUS_RANK } from "./rollupStatus";
import type {
  CampaignGoal,
  PulseClientGoalRollup,
  PulseSnapshotRow,
} from "./types";

/** One dashboard row per client × platform × goal (not per individual campaign). */
export function rollupCampaignRowsByClientGoal(input: {
  campaignRows: Array<PulseCampaignGoalRow>;
  snapshotsByClient: Map<string, PulseSnapshotRow>;
  deliveryHintsPending?: boolean;
  metaTableIds?: Set<string>;
}): Array<PulseClientGoalRollup> {
  const groups = groupByClientPlatformGoal(input.campaignRows);
  const liveClientPlatforms = liveClientPlatformKeys(input.campaignRows);

  const rollups: Array<PulseClientGoalRollup> = [];
  for (const [key, campaigns] of groups) {
    const parts = key.split(":");
    const client_id = parts[0];
    const platform = parts[1] as PulsePlatform;
    rollups.push(
      buildGoalRollup({
        key,
        client_id,
        platform,
        goal: parts[2] as CampaignGoal,
        campaigns,
        snapshot: input.snapshotsByClient.get(client_id) ?? null,
        hintsPending: Boolean(input.deliveryHintsPending && input.metaTableIds),
        metaTableIds: input.metaTableIds,
        liveElsewhere: liveClientPlatforms.has(`${client_id}:${platform}`),
      }),
    );
  }

  return rollups.sort(
    (a, b) =>
      PULSE_STATUS_RANK[a.status] - PULSE_STATUS_RANK[b.status] ||
      a.client_id.localeCompare(b.client_id) ||
      a.platform.localeCompare(b.platform) ||
      a.goal.localeCompare(b.goal),
  );
}

/** Campaign rows grouped by `client:platform:goal`, leaving out unknown goals. */
function groupByClientPlatformGoal(
  campaignRows: Array<PulseCampaignGoalRow>,
): Map<string, Array<PulseCampaignGoalRow>> {
  const groups = new Map<string, Array<PulseCampaignGoalRow>>();
  for (const row of campaignRows) {
    if (row.goal === "unknown") {
      continue;
    }
    const key = `${row.client_id}:${row.platform}:${row.goal}`;
    const list = groups.get(key) || [];
    list.push(row);
    groups.set(key, list);
  }
  return groups;
}

/**
 * Client + platform pairs with a live campaign in any goal: a paused goal
 * beside them is not a "nothing live" warning.
 */
function liveClientPlatformKeys(
  campaignRows: Array<PulseCampaignGoalRow>,
): Set<string> {
  return new Set(
    campaignRows
      .filter(
        (row) => row.goal !== "unknown" && row.delivery_status === "active",
      )
      .map((row) => `${row.client_id}:${row.platform}`),
  );
}
