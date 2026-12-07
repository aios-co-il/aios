import { type ReactNode, useState } from "react";
import type { AdPreviewSource } from "@/components/reports/AdPreview/AdPreviewContext";
import type { AdsReportTable } from "@/components/reports/AdsGoalTables/adsGoalTablesTypes";
import type { AdsEntityLevel } from "@/lib/adsEntityLevel";
import type { DashboardAdsRecord } from "@/lib/dashboardCampaignGoals";
import {
  type DashboardAdsPlatform,
  DashboardAdsLevels,
  type DashboardLevelRead,
} from "./DashboardAdsLevels";

/** Rows a tab reads on its own, in place of the dashboard's records. */
type LevelSource = DashboardLevelRead & {
  records?: Array<DashboardAdsRecord>;
};

/**
 * The level shared by a dashboard's Facebook and Google Ads tabs, and each
 * tab's `renderTables` for its report component. Both dashboards use it, so
 * the shared link shows the internal page's level tables.
 */
export function useDashboardAdsLevels({
  records,
  tables,
  adPreviewOf,
}: {
  records: Array<DashboardAdsRecord>;
  tables: Array<AdsReportTable>;
  adPreviewOf: (tableId: string) => AdPreviewSource | null;
}) {
  const [level, setLevel] = useState<AdsEntityLevel>("campaign");

  /** The platform tab's tables at the shown level, around its campaign tables. */
  function renderTablesFor(
    platform: DashboardAdsPlatform,
    source?: LevelSource,
  ) {
    return (campaignTables: ReactNode) => (
      <DashboardAdsLevels
        platform={platform}
        records={source?.records ?? records}
        tables={tables}
        level={level}
        onLevelChange={setLevel}
        campaignTables={campaignTables}
        adPreviewOf={adPreviewOf}
        loading={source?.loading}
        failed={source?.failed}
      />
    );
  }

  return { level, renderTablesFor };
}

/** A shared dashboard's ad levels: an ad name previews through its share link. */
export function useSharedDashboardAdsLevels({
  shareToken,
  ...levels
}: {
  records: Array<DashboardAdsRecord>;
  tables: Array<AdsReportTable>;
  shareToken: string | undefined;
}) {
  return useDashboardAdsLevels({
    ...levels,
    adPreviewOf: (tableId) =>
      shareToken ? { dashboardShareToken: shareToken, tableId } : null,
  });
}
