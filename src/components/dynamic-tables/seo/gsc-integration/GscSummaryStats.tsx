import type { ReactNode } from "react";
import { Award, Eye, MousePointerClick, Target } from "lucide-react";
import { gscCtrAsPercent } from "@/lib/gscFormat";
import type { GscKeywordData } from "./gscTypes";

/** One labelled total in the summary row. */
function Stat({
  icon,
  label,
  value,
}: {
  icon: ReactNode;
  label: string;
  value: ReactNode;
}) {
  return (
    <div className="text-center">
      <div className="flex items-center justify-center gap-1 text-xs text-muted-foreground">
        {icon}
        {label}
      </div>
      <p className="text-sm font-bold">{value}</p>
    </div>
  );
}

/** Mean CTR of the rows that have one, as "x.y%", or "—". */
function averageCtr(data: Array<GscKeywordData>): string {
  const values = data
    .map((row) => gscCtrAsPercent(row.ctr))
    .filter((v): v is number => v != null);
  if (values.length === 0) {
    return "—";
  }
  return `${(values.reduce((a, b) => a + b, 0) / values.length).toFixed(1)}%`;
}

/** Totals of clicks, impressions, mean CTR and first-page queries. */
export function GscSummaryStats({ data }: { data: Array<GscKeywordData> }) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
      <Stat
        icon={<MousePointerClick className="h-3 w-3" />}
        label="קליקים"
        value={data.reduce((sum, row) => sum + row.clicks, 0).toLocaleString()}
      />
      <Stat
        icon={<Eye className="h-3 w-3" />}
        label="חשיפות"
        value={data
          .reduce((sum, row) => sum + row.impressions, 0)
          .toLocaleString()}
      />
      <Stat
        icon={<Target className="h-3 w-3" />}
        label="CTR ממוצע"
        value={averageCtr(data)}
      />
      <Stat
        icon={<Award className="h-3 w-3" />}
        label="עמוד ראשון"
        value={data.filter((row) => row.position <= 10).length}
      />
    </div>
  );
}
