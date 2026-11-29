import { type ReactNode, useMemo } from "react";
import type { AdPreviewSource } from "@/components/reports/AdPreview/AdPreviewContext";
import { useAdsLevelRecords } from "@/components/reports/AdsCampaignFilter/useAdsLevelRecords";
import { AdsEntityLevelTabs } from "@/components/reports/AdsEntityLevelTabs";
import { AdsGoalTables } from "@/components/reports/AdsGoalTables/AdsGoalTables";
import type {
  AdsReportRecord,
  AdsReportTable,
} from "@/components/reports/AdsGoalTables/adsGoalTablesTypes";
import { AdsLevelEmptyState } from "@/components/reports/AdsLevelEmptyState";
import type { AdsEntityLevel } from "@/lib/adsEntityLevel";
import {
  type DashboardAdsRecord,
  META_SOURCES,
} from "@/lib/dashboardCampaignGoals";

/** The dashboard tab the level tables sit in. */
export type DashboardAdsPlatform = "facebook" | "google_ads";

/** How the rows below the campaign level arrived, when read on their own. */
export type DashboardLevelRead = {
  loading?: boolean;
  /** The read failed: the tab says so instead of "no data yet". */
  failed?: boolean;
};

type Props = DashboardLevelRead & {
  platform: DashboardAdsPlatform;
  /** The dashboard's rows in the period at every level. */
  records: Array<DashboardAdsRecord>;
  tables: Array<AdsReportTable>;
  level: AdsEntityLevel;
  onLevelChange: (level: AdsEntityLevel) => void;
  /** The dashboard's own campaign tables, shown at the campaign level. */
  campaignTables: ReactNode;
  /** Where a report's ad names open their preview; null for none. */
  adPreviewOf: (tableId: string) => AdPreviewSource | null;
};

/** The table kinds whose rows each dashboard tab lists, as `_source`. */
const PLATFORM_SOURCES: Record<DashboardAdsPlatform, ReadonlySet<string>> = {
  facebook: META_SOURCES,
  google_ads: new Set(["google_ads"]),
};

type TableRecord = AdsReportRecord & { _tableId?: string };

type LevelGroup = { table: AdsReportTable; records: Array<AdsReportRecord> };

/**
 * A dashboard platform tab's campaign / ad set / ad tabs with the campaign
 * picker, as on the report. The campaign level keeps the dashboard's tables;
 * below it each report's goal tables list that level's rows. The tab's
 * figures and charts stay campaign sums: only the tables change level.
 */
export function DashboardAdsLevels({
  platform,
  records,
  tables,
  level,
  onLevelChange,
  campaignTables,
  adPreviewOf,
  loading = false,
  failed = false,
}: Props) {
  const platformRecords = useMemo(
    () => platformRows(records, PLATFORM_SOURCES[platform]),
    [records, platform],
  );
  const { levelRecords, campaignFilter } = useAdsLevelRecords(
    platformRecords,
    level,
  );
  const groups = useMemo(
    () => groupByTable(levelRecords, tables),
    [levelRecords, tables],
  );

  return (
    <>
      {platformRecords.length > 0 && (
        <AdsEntityLevelTabs
          value={level}
          onChange={onLevelChange}
          campaignFilter={campaignFilter}
        />
      )}
      {level === "campaign" ? (
        campaignTables
      ) : groups.length > 0 ? (
        groups.map(({ table, records: tableRecords }) => (
          <AdsGoalTables
            key={table.id}
            table={table}
            records={tableRecords}
            // The period comparison stays on the campaign tables: the shared
            // dashboard's previous period has Meta's campaign rows only.
            previousRecords={undefined}
            level={level}
            woo={null}
            manualRoi={{ readOnly: true }}
            showTrackingWarnings={false}
            adPreview={adPreviewOf(table.id)}
          />
        ))
      ) : (
        <LevelEmptyState level={level} loading={loading} failed={failed} />
      )}
    </>
  );
}

/** The level's empty card: loading, failed, or no rows yet. */
function LevelEmptyState({
  level,
  loading,
  failed,
}: DashboardLevelRead & { level: AdsEntityLevel }) {
  if (loading) {
    return (
      <AdsLevelEmptyState level={level}>טוען נתונים...</AdsLevelEmptyState>
    );
  }
  if (failed) {
    return (
      <AdsLevelEmptyState level={level} className="border-destructive/50">
        טעינת הנתונים ברמה זו נכשלה. רעננו את הדף כדי לנסות שוב.
      </AdsLevelEmptyState>
    );
  }
  return <AdsLevelEmptyState level={level} />;
}

/** The rows of the tab's platform, each with its data. */
function platformRows(
  records: Array<DashboardAdsRecord>,
  sources: ReadonlySet<string>,
): Array<TableRecord> {
  return records
    .filter((record) => sources.has(record._source ?? ""))
    .map((record) => ({ _tableId: record._tableId, data: record.data ?? {} }));
}

/** The rows split by their report table, in the dashboard's table order. */
function groupByTable(
  records: Array<TableRecord>,
  tables: Array<AdsReportTable>,
): Array<LevelGroup> {
  return tables
    .map((table) => ({
      table,
      records: records.filter((record) => record._tableId === table.id),
    }))
    .filter((group) => group.records.length > 0);
}
