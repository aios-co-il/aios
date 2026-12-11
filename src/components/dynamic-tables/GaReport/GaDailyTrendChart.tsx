import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ReportSection } from "@/components/report-ui/ReportSection";
import {
  REPORT_AXIS_TICK,
  REPORT_CHART,
} from "@/components/report-ui/reportChartTheme";
import type { AnalyticsReportMode } from "@/lib/analyticsReportMode";
import type { GaDailyPoint } from "./gaDaily";
import { formatGaNumber } from "./gaRecord";

/** Props for {@link GaDailyTrendChart}. */
interface GaDailyTrendChartProps {
  dailyData: Array<GaDailyPoint>;
  reportMode: AnalyticsReportMode;
}

/** Sessions, users, views and purchases or leads per day. */
export function GaDailyTrendChart({
  dailyData,
  reportMode,
}: GaDailyTrendChartProps) {
  return (
    <ReportSection title="מגמות יומיות">
      <div className="h-[300px]">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={dailyData}>
            <CartesianGrid stroke={REPORT_CHART.grid} vertical={false} />
            <XAxis
              dataKey="displayDate"
              tick={REPORT_AXIS_TICK}
              axisLine={false}
              tickLine={false}
            />
            <YAxis tick={REPORT_AXIS_TICK} axisLine={false} tickLine={false} />
            <Tooltip
              formatter={(value: number) => formatGaNumber(value)}
              contentStyle={{ direction: "rtl", textAlign: "right" }}
            />
            <Legend />
            <Line
              type="monotone"
              dataKey="sessions"
              name="סשנים"
              stroke={REPORT_CHART.primary}
              strokeWidth={2.5}
              dot={false}
            />
            <Line
              type="monotone"
              dataKey="users"
              name="משתמשים"
              stroke={REPORT_CHART.secondary}
              strokeWidth={2}
              dot={false}
            />
            <Line
              type="monotone"
              dataKey="pageviews"
              name="צפיות"
              stroke="#F59E0B"
              strokeWidth={2}
              dot={false}
            />
            {reportMode === "ecommerce" ? (
              <Line
                type="monotone"
                dataKey="purchases"
                name="רכישות"
                stroke="#EF4444"
                strokeWidth={2}
                dot={false}
              />
            ) : (
              <Line
                type="monotone"
                dataKey="conversions"
                name="המרות (לידים)"
                stroke="#8B5CF6"
                strokeWidth={2}
                dot={false}
              />
            )}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </ReportSection>
  );
}
