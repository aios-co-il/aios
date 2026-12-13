import { format } from "date-fns";
import { he } from "date-fns/locale";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { type DayBucket, formatCount, formatUsd } from "./costStats";

/** Cost per day over the range, as bars. */
export function DailyCostChart({ byDay }: { byDay: Array<DayBucket> }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">עלות יומית ($)</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={byDay}>
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="hsl(var(--border))"
              />
              <XAxis
                dataKey="date"
                tickFormatter={(d) =>
                  format(new Date(d), "d/M", { locale: he })
                }
                fontSize={11}
              />
              <YAxis fontSize={11} />
              <Tooltip
                labelFormatter={(d) =>
                  format(new Date(d as string), "EEEE d/M", { locale: he })
                }
                formatter={(v: number, name: string) =>
                  name === "cost" ? formatUsd(v) : formatCount(v)
                }
                contentStyle={{
                  background: "hsl(var(--popover))",
                  border: "1px solid hsl(var(--border))",
                  borderRadius: 8,
                  fontSize: 12,
                }}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar
                dataKey="cost"
                name="עלות $"
                fill="hsl(var(--primary))"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
