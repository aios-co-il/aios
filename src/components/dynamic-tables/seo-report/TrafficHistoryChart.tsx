import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

/** Formats a tooltip value as a localized traffic number. */
function trafficTooltip(value: number): [string, string] {
  return [value.toLocaleString(), "תנועה"];
}

/** Labels a tooltip with its month. */
function dateLabel(label: unknown): string {
  return `תאריך: ${label}`;
}

/** The organic traffic history line chart. */
export function TrafficHistoryChart({
  data,
}: {
  data: Array<{ date: string; traffic: number }>;
}) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">היסטוריית תנועה אורגנית</CardTitle>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={250}>
          <LineChart data={data}>
            <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
            <XAxis dataKey="date" fontSize={12} />
            <YAxis fontSize={12} />
            <Tooltip formatter={trafficTooltip} labelFormatter={dateLabel} />
            <Line
              type="monotone"
              dataKey="traffic"
              stroke="hsl(var(--primary))"
              strokeWidth={2.5}
              dot={{ fill: "hsl(var(--primary))", r: 4 }}
              activeDot={{ r: 6 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}
