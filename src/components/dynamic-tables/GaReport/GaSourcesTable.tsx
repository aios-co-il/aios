import { Badge } from "@/components/ui/badge";
import { ReportSection } from "@/components/report-ui/ReportSection";
import type { AnalyticsReportMode } from "@/lib/analyticsReportMode";
import { GA_COLORS, formatGaCurrency, formatGaNumber } from "./gaRecord";
import type { TrafficSource } from "./trafficSources";

const HEAD = "text-center py-2 px-3 font-medium";
const CELL = "text-center py-2 px-3";

/** Props for {@link GaSourcesTable}. */
interface GaSourcesTableProps {
  sources: Array<TrafficSource>;
  reportMode: AnalyticsReportMode;
}

/** Every source's figures, with store or lead columns by report mode. */
export function GaSourcesTable({ sources, reportMode }: GaSourcesTableProps) {
  const ecommerce = reportMode === "ecommerce";
  return (
    <ReportSection title="מקורות תנועה - פירוט">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b">
              <th className="text-right py-2 px-3 font-medium">מקור / ערוץ</th>
              <th className={HEAD}>סשנים</th>
              <th className={HEAD}>משתמשים</th>
              <th className={HEAD}>חדשים</th>
              <th className={HEAD}>צפיות</th>
              <th className={HEAD}>Bounce</th>
              <th className={HEAD}>זמן ממוצע</th>
              <th className={HEAD}>המרות</th>
              {ecommerce ? (
                <>
                  <th className={HEAD}>הוספה לעגלה</th>
                  <th className={HEAD}>רכישות</th>
                  <th className={HEAD}>שווי רכישות</th>
                </>
              ) : (
                <>
                  <th className={HEAD}>שיעור המרה</th>
                </>
              )}
            </tr>
          </thead>
          <tbody>
            {sources.map((source, index) => (
              <SourceRow
                key={index}
                source={source}
                index={index}
                ecommerce={ecommerce}
              />
            ))}
            {sources.length === 0 && (
              <tr>
                <td
                  colSpan={ecommerce ? 11 : 9}
                  className="text-center py-8 text-muted-foreground"
                >
                  אין נתוני מקורות תנועה להצגה בטווח הנוכחי
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </ReportSection>
  );
}

/** One source's row. */
function SourceRow({
  source,
  index,
  ecommerce,
}: {
  source: TrafficSource;
  index: number;
  ecommerce: boolean;
}) {
  return (
    <tr className="border-b hover:bg-muted/50">
      <td className="py-2 px-3 font-medium">
        <div className="flex items-center gap-2">
          <div
            className="w-2 h-2 rounded-full"
            style={{ backgroundColor: GA_COLORS[index % GA_COLORS.length] }}
          />
          {source.name}
        </div>
      </td>
      <td className={CELL}>{formatGaNumber(source.sessions)}</td>
      <td className={CELL}>{formatGaNumber(source.users)}</td>
      <td className={CELL}>{formatGaNumber(source.newUsers)}</td>
      <td className={CELL}>{formatGaNumber(source.pageviews)}</td>
      <td className={CELL}>{Number(source.bounceRate).toFixed(1)}%</td>
      <td className={CELL}>{Number(source.avgDuration).toFixed(1)}s</td>
      <td className={CELL}>
        {source.conversions > 0 ? (
          <Badge variant="secondary">{source.conversions}</Badge>
        ) : (
          "-"
        )}
      </td>
      {ecommerce ? (
        <>
          <td className={CELL}>{formatGaNumber(source.addToCart)}</td>
          <td className={CELL}>{formatGaNumber(source.purchases)}</td>
          <td className={CELL}>{formatGaCurrency(source.purchaseValue)}</td>
        </>
      ) : (
        <>
          <td className={CELL}>
            {source.sessions > 0
              ? ((source.conversions / source.sessions) * 100).toFixed(2) + "%"
              : "-"}
          </td>
        </>
      )}
    </tr>
  );
}
