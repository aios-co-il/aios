import { ReportSection } from "@/components/report-ui/ReportSection";
import type { GaTopPage } from "./gaDashboardData";
import { formatGaNumber } from "./gaRecord";

/** The most viewed pages with sessions and average time. */
export function GaTopPagesTable({ pages }: { pages: Array<GaTopPage> }) {
  return (
    <ReportSection title="עמודים מובילים">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b">
              <th className="text-right py-2 px-3 font-medium">נתיב עמוד</th>
              <th className="text-center py-2 px-3 font-medium">צפיות</th>
              <th className="text-center py-2 px-3 font-medium">סשנים</th>
              <th className="text-center py-2 px-3 font-medium">זמן ממוצע</th>
            </tr>
          </thead>
          <tbody>
            {pages.map((page, index) => (
              <tr key={index} className="border-b hover:bg-muted/50">
                <td className="py-2 px-3 font-mono text-xs max-w-[300px] truncate">
                  {page.path}
                </td>
                <td className="text-center py-2 px-3">
                  {formatGaNumber(page.pageviews)}
                </td>
                <td className="text-center py-2 px-3">
                  {formatGaNumber(page.sessions)}
                </td>
                <td className="text-center py-2 px-3">
                  {Number(page.avgDuration).toFixed(1)}s
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </ReportSection>
  );
}
