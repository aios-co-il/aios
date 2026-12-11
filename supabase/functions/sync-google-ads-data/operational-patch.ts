/**
 * What the operational check stores on a Google report's settings: when it ran, each
 * campaign's status and each campaign's last change. A part Google did not answer is left
 * out, so the stored value stays.
 */
import { operationalCampaignStates } from "../_shared/campaign-goal/delivery-status.ts";
import type { OperationalCampaignState } from "../_shared/campaign-operational-health.ts";
import {
  type CampaignChange,
  readCampaignChanges,
  type Search,
} from "./campaign-changes.ts";

export type OperationalSettingsPatch = {
  operational_status_checked_at: string;
  operational_campaign_states?: Record<string, OperationalCampaignState>;
  last_campaign_changes?: Record<string, CampaignChange>;
};

/** The settings patch for one operational check. */
export async function operationalSettingsPatch(
  search: Search,
  check: {
    checkedAt: string;
    campaigns: Array<OperationalCampaignState> | null;
  },
): Promise<OperationalSettingsPatch> {
  const changes = await readCampaignChanges(search);
  return {
    operational_status_checked_at: check.checkedAt,
    ...(check.campaigns
      ? {
          operational_campaign_states: operationalCampaignStates(
            check.campaigns,
          ),
        }
      : {}),
    ...(changes ? { last_campaign_changes: changes } : {}),
  };
}
