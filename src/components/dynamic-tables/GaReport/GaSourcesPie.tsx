import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { ReportSection } from "@/components/report-ui/ReportSection";
import { GA_COLORS, formatGaCurrency, formatGaNumber } from "./gaRecord";
import type { TrafficSource } from "./trafficSources";

/** One slice: the six busiest sources with sessions, names cut at 20 chars. */
function pieSlices(sources: Array<TrafficSource>) {
  return sources
    .filter((source) => source.sessions > 0)
    .slice(0, 6)
    .map((source, index) => ({
      name:
        source.name.length > 20
          ? source.name.substring(0, 20) + "..."
          : source.name,
      value: source.sessions,
      purchaseValue: source.purchaseValue,
      fill: GA_COLORS[index % GA_COLORS.length],
    }));
}

/** The sessions-by-source pie with its legend below. */
export function GaSourcesPie({ sources }: { sources: Array<TrafficSource> }) {
  const pieData = pieSlices(sources);
  return (
    <ReportSection title="התפלגות תנועה לפי מקור">
      <div className="h-[250px]">
        {pieData.length > 0 ? (
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={pieData}
                cx="50%"
                cy="50%"
                labelLine={false}
                outerRadius={90}
                dataKey="value"
              >
                {pieData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.fill} />
                ))}
              </Pie>
              <Tooltip
                formatter={(value: number) => formatGaNumber(value)}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) {
                    return null;
                  }
                  const d = payload[0].payload;
                  return (
                    <div
                      className="bg-background border rounded-lg p-2 shadow-lg text-sm"
                      dir="rtl"
                    >
                      <p className="font-medium">{d.name}</p>
                      <p>סשנים: {formatGaNumber(d.value)}</p>
                      {d.purchaseValue > 0 && (
                        <p>שווי רכישות: {formatGaCurrency(d.purchaseValue)}</p>
                      )}
                    </div>
                  );
                }}
              />
            </PieChart>
          </ResponsiveContainer>
        ) : (
          <div className="h-full flex items-center justify-center text-sm text-muted-foreground">
            אין נתוני מקורות תנועה לתקופה הזו
          </div>
        )}
      </div>
      {pieData.length > 0 && (
        <div className="flex flex-wrap justify-center gap-x-4 gap-y-2 mt-4">
          {pieData.map((entry, index) => (
            <div
              key={index}
              className="flex items-center gap-1.5 text-xs whitespace-nowrap"
            >
              <div
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: entry.fill }}
              />
              <span className="truncate max-w-[120px]">{entry.name}</span>
              <span className="text-muted-foreground">
                ({formatGaNumber(entry.value)})
              </span>
            </div>
          ))}
        </div>
      )}
    </ReportSection>
  );
}
