import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ReportSection } from "@/components/report-ui/ReportSection";
import { useIsMobile } from "@/hooks/use-mobile";
import type { AnalyticsReportMode } from "@/lib/analyticsReportMode";
import { GA_COLORS, formatGaCurrency, formatGaNumber } from "./gaRecord";
import type { TrafficSource } from "./trafficSources";

/** Props for {@link GaSourcesBarChart}. */
interface GaSourcesBarChartProps {
  sources: Array<TrafficSource>;
  reportMode: AnalyticsReportMode;
}

/** One coloured cell per bar, keyed with the series prefix. */
function barCells(count: number, prefix: string) {
  return Array.from({ length: count }, (_, index) => (
    <Cell
      key={`${prefix}${index}`}
      fill={GA_COLORS[index % GA_COLORS.length]}
    />
  ));
}

/** The ten busiest sources: sessions next to purchase value or conversions. */
export function GaSourcesBarChart({
  sources,
  reportMode,
}: GaSourcesBarChartProps) {
  const isMobile = useIsMobile();
  const top = sources.slice(0, 10);
  const ecommerce = reportMode === "ecommerce";
  return (
    <ReportSection
      title={
        ecommerce
          ? "מקורות תנועה - סשנים ושווי רכישות"
          : "מקורות תנועה - סשנים והמרות"
      }
    >
      <div
        className={isMobile ? "h-[320px] overflow-x-auto" : "h-[400px]"}
        dir="ltr"
      >
        <ResponsiveContainer
          width="100%"
          height="100%"
          minWidth={isMobile ? 320 : undefined}
        >
          <BarChart
            data={top}
            layout="vertical"
            margin={{ left: 10, right: isMobile ? 48 : 160 }}
          >
            <CartesianGrid
              strokeDasharray="3 3"
              className="opacity-30"
              horizontal={false}
            />
            <XAxis type="number" fontSize={isMobile ? 10 : 12} />
            <YAxis
              dataKey="name"
              type="category"
              width={isMobile ? 88 : 150}
              fontSize={isMobile ? 9 : 11}
              tickLine={false}
              axisLine={false}
              orientation="right"
              tick={{ fill: "currentColor", textAnchor: "start" }}
            />
            <Tooltip
              formatter={(value: number, name: string) =>
                name === "שווי רכישות"
                  ? formatGaCurrency(value)
                  : formatGaNumber(value)
              }
              contentStyle={{ direction: "rtl", textAlign: "right" }}
            />
            <Bar dataKey="sessions" name="סשנים" radius={[0, 4, 4, 0]}>
              {barCells(top.length, "cell-")}
            </Bar>
            {ecommerce ? (
              <Bar
                dataKey="purchaseValue"
                name="שווי רכישות"
                radius={[0, 4, 4, 0]}
                opacity={0.6}
              >
                {barCells(top.length, "cell-pv-")}
              </Bar>
            ) : (
              <Bar
                dataKey="conversions"
                name="המרות"
                radius={[0, 4, 4, 0]}
                opacity={0.6}
              >
                {barCells(top.length, "cell-cv-")}
              </Bar>
            )}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </ReportSection>
  );
}
