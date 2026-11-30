import { useMemo } from "react";
import { filterRecordsByCampaign } from "@/components/reports/AdsCampaignFilter/adsCampaignFilter";
import { useAdsCampaignFilter } from "@/components/reports/AdsCampaignFilter/useAdsCampaignFilter";
import {
  type AdsEntityLevel,
  filterRecordsByEntityLevel,
} from "@/lib/adsEntityLevel";

/**
 * The records at the shown entity level and campaign pick, as on the internal
 * report, with `previousAtLevel` to cut the previous period the same way. The
 * caller owns `level`: a dashboard shares one level across its ads tabs. A
 * non-ads report (`isAds` false) keeps every record.
 */
export function useAdsLevelRecords<
  T extends { data?: Record<string, unknown> },
>(allRecords: Array<T>, level: AdsEntityLevel, isAds = true) {
  // No pre-filter by report_type, like the internal report.
  const allLevelRecords = useMemo(
    () => (isAds ? filterRecordsByEntityLevel(allRecords, level) : allRecords),
    [allRecords, isAds, level],
  );
  const campaignFilter = useAdsCampaignFilter(allLevelRecords, level);

  /** The previous period's records at the shown level and campaign. */
  function previousAtLevel<P extends { data?: Record<string, unknown> }>(
    previous: Array<P>,
  ) {
    return filterRecordsByEntityLevel(
      filterRecordsByCampaign(previous, campaignFilter.control.value),
      level,
    );
  }

  return {
    levelRecords: campaignFilter.records,
    campaignFilter: campaignFilter.control,
    previousAtLevel,
  };
}
