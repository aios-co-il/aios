import type { ReactNode } from "react";
import { Activity, AlertCircle, Clock, Coins, DollarSign } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { type CostStats, formatCount, formatUsd } from "./costStats";

/** Four headline numbers: cost, tokens, average time, errors. */
export function CostKpis({ stats }: { stats: CostStats }) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
      <KpiCard
        icon={<DollarSign className="h-4 w-4 text-emerald-500" />}
        label="עלות כוללת"
        value={formatUsd(stats.costUsd)}
        sub={`${stats.calls} ריצות`}
      />
      <KpiCard
        icon={<Coins className="h-4 w-4 text-amber-500" />}
        label="טוקנים"
        value={formatCount(stats.tokensIn + stats.tokensOut)}
        sub={`${formatCount(stats.tokensIn)} in · ${formatCount(stats.tokensOut)} out`}
      />
      <KpiCard
        icon={<Clock className="h-4 w-4 text-blue-500" />}
        label="זמן ממוצע"
        value={
          stats.calls ? `${Math.round(stats.durationMs / stats.calls)}ms` : "—"
        }
        sub={`${(stats.durationMs / 1000).toFixed(1)}s סה״כ`}
      />
      <KpiCard
        icon={
          stats.errors > 0 ? (
            <AlertCircle className="h-4 w-4 text-red-500" />
          ) : (
            <Activity className="h-4 w-4 text-green-500" />
          )
        }
        label="שגיאות"
        value={`${stats.errors}`}
        sub={
          stats.calls
            ? `${((stats.errors / stats.calls) * 100).toFixed(1)}% שגיאה`
            : "—"
        }
      />
    </div>
  );
}

/** One headline number with its label, icon and a small line under it. */
function KpiCard({
  icon,
  label,
  value,
  sub,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  sub?: string;
}) {
  return (
    <Card>
      <CardContent className="p-3">
        <div className="flex items-center justify-between mb-1">
          <span className="text-xs text-muted-foreground">{label}</span>
          {icon}
        </div>
        <div className="text-xl font-bold tabular-nums">{value}</div>
        {sub && (
          <div className="text-[11px] text-muted-foreground mt-0.5">{sub}</div>
        )}
      </CardContent>
    </Card>
  );
}
