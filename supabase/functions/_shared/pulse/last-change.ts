/**
 * When a campaign was last changed, for the pulse's "last change" column: the newest of the
 * rows' own update times and what the syncs store on the report's settings. Meta stores one
 * account-wide entry (`last_meta_activity`); Google stores one per campaign from its change
 * history (`last_campaign_changes`).
 */

type CampaignChange = { at?: string | null };

export type LastChangeSettings = {
  last_campaign_updated_at?: string | null;
  last_meta_activity?: CampaignChange | null;
  last_campaign_changes?: Record<string, CampaignChange> | null;
};

/** The newest change time, or null when nothing recorded one. */
export function campaignLastChangeAt(
  rowUpdatedTimes: Array<string | null | undefined>,
  settings: LastChangeSettings,
  campaignId: string | null | undefined,
): string | null {
  const candidates = [
    ...rowUpdatedTimes,
    settings.last_campaign_updated_at,
    settings.last_meta_activity?.at,
    campaignId ? settings.last_campaign_changes?.[campaignId]?.at : null,
  ];
  const times = candidates.filter(Boolean).map(String).sort();
  return times.at(-1) || null;
}
