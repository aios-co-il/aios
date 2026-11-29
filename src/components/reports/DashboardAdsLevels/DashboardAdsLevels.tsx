import { type ReactNode, useMemo } from "react";
import type { AdPreviewSource } from "@/components/reports/AdPreview/AdPreviewContext";
import { useAdsCampaignFilter } from "@/components/reports/AdsCampaignFilter/useAdsCampaignFilter";
import { AdsEntityLevelTabs } from "@/components/reports/AdsEntityLevelTabs";
import { AdsGoalTables } from "@/components/reports/AdsGoalTables/AdsGoalTables";
import type {
  AdsReportRecord,
  AdsReportTable,
} from "@/components/reports/AdsGoalTables/adsGoalTablesTypes";
import { Card, CardContent } from "@/components/ui/card";
import {
  ADS_ENTITY_LEVEL_LABELS,
  type AdsEntityLevel,
  filterRecordsByEntityLevel,
} from "@/lib/adsEntityLevel";
import { META_SOURCES } from "@/lib/dashboardCampaignGoals";

/** A dashboard row at any level, tagged with its table. */
export type DashboardLevelRecord = {
  _source?: string | null;
  _tableId?: string;
  data?: Record<string, unknown> | null;
};

type Props = {
  /** The dashboard tab the tables sit in. */
  platform: "facebook" | "google_ads";
  /** The dashboard's rows in the period at every level. */
  records: Array<DashboardLevelRecord>;
  tables: Array<AdsReportTable>;
  level: AdsEntityLevel;
  onLevelChange: (level: AdsEntityLevel) => void;
  /** The dashboard's own campaign tables, shown at the campaign level. */
  campaignTables: ReactNode;
  /** Where a report's ad names open their preview; null for none. */
  adPreviewOf: (tableId: string) => AdPreviewSource | null;
  /** True while the rows below the campaign level are being read. */
  loading?: boolean;
};

/** The table kinds whose rows each dashboard tab lists, as `_source`. */
const PLATFORM_SOURCES: Record<Props["platform"], ReadonlySet<string>> = {
  facebook: META_SOURCES,
  google_ads: new Set(["google_ads"]),
};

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
}: Props) {
  const platformRecords = useMemo(
    () => platformRows(records, PLATFORM_SOURCES[platform]),
    [records, platform],
  );
  const allLevelRecords = useMemo(
    () => filterRecordsByEntityLevel(platformRecords, level),
    [platformRecords, level],
  );
  const campaignFilter = useAdsCampaignFilter(allLevelRecords, level);
  const groups = useMemo(
    () => groupByTable(campaignFilter.records, tables),
    [campaignFilter.records, tables],
  );

  return (
    <>
      {platformRecords.length > 0 && (
        <AdsEntityLevelTabs
          value={level}
          onChange={onLevelChange}
          campaignFilter={campaignFilter.control}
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
            // The comparison stays on the campaign tables.
            previousRecords={undefined}
            level={level}
            woo={null}
            manualRoi={{ readOnly: true }}
            showTrackingWarnings={false}
            adPreview={adPreviewOf(table.id)}
          />
        ))
      ) : (
        <Card className="border-dashed">
          <CardContent
            className="py-8 text-center text-sm text-muted-foreground"
            dir="rtl"
          >
            {loading
              ? "טוען נתונים..."
              : `אין עדיין נתונים ברמת ${ADS_ENTITY_LEVEL_LABELS[level]}.`}
          </CardContent>
        </Card>
      )}
    </>
  );
}

/** The rows of the tab's platform, each with its data. */
function platformRows(
  records: Array<DashboardLevelRecord>,
  sources: ReadonlySet<string>,
): Array<AdsReportRecord & { _tableId?: string }> {
  return records
    .filter((record) => sources.has(record._source ?? ""))
    .map((record) => ({ _tableId: record._tableId, data: record.data ?? {} }));
}

/** The rows split by their report table, in the dashboard's table order. */
function groupByTable(
  records: Array<AdsReportRecord & { _tableId?: string }>,
  tables: Array<AdsReportTable>,
): Array<LevelGroup> {
  return tables
    .map((table) => ({
      table,
      records: records.filter((record) => record._tableId === table.id),
    }))
    .filter((group) => group.records.length > 0);
}
