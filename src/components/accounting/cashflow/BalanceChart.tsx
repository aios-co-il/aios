import { LineChart as LineChartIcon } from "lucide-react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { fmt, monthLabel, UNASSIGNED } from "./cashflowFormat";
import type { AgencyRow, BalancePoint } from "./cashflowTypes";

/** The month's running balance, actual against expected, for all agencies or one. */
export function BalanceChart({
  selectedMonth,
  rows,
  chartAgency,
  onChartAgencyChange,
  points,
}: {
  selectedMonth: string;
  rows: Array<AgencyRow>;
  chartAgency: string;
  onChartAgencyChange: (agency: string) => void;
  points: Array<BalancePoint>;
}) {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between flex-wrap gap-2">
          <CardTitle className="text-lg flex items-center gap-2">
            <LineChartIcon className="h-5 w-5" />
            יתרת תזרים מצטברת — {monthLabel(selectedMonth)}
          </CardTitle>
          <Select value={chartAgency} onValueChange={onChartAgencyChange}>
            <SelectTrigger className="w-[200px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">כל הסוכנויות</SelectItem>
              {rows
                .filter((r) => r.id !== UNASSIGNED)
                .map((r) => (
                  <SelectItem key={r.id} value={r.id}>
                    {r.name}
                  </SelectItem>
                ))}
            </SelectContent>
          </Select>
        </div>
      </CardHeader>
      <CardContent>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={points}
              margin={{ top: 5, right: 10, left: 10, bottom: 5 }}
            >
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="day" />
              <YAxis tickFormatter={(v) => `₪${(v / 1000).toFixed(0)}K`} />
              <Tooltip
                formatter={(v) => fmt(Number(v))}
                labelFormatter={(l) => `יום ${l}`}
              />
              <Legend />
              <ReferenceLine
                y={0}
                stroke="hsl(var(--destructive))"
                strokeDasharray="3 3"
              />
              <Line
                type="monotone"
                dataKey="actual"
                name="בפועל"
                stroke="hsl(var(--primary))"
                strokeWidth={2}
                dot={false}
              />
              <Line
                type="monotone"
                dataKey="expected"
                name="צפוי"
                stroke="hsl(var(--muted-foreground))"
                strokeWidth={2}
                strokeDasharray="5 5"
                dot={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
