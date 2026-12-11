import type { ReactNode } from "react";
import { Award, Eye, MousePointerClick, Target } from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";
import { formatGscCtrPercent } from "@/lib/gscFormat";

import { formatNumber } from "./formatNumber";
import type { AggregatedData } from "./gscQueries";

/** Clicks, impressions, average CTR and first-page queries. */
export function GscKpiCards({ totals }: { totals: AggregatedData["totals"] }) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      <KpiCard
        icon={<MousePointerClick className="h-4 w-4 text-primary" />}
        label="קליקים"
      >
        {formatNumber(totals.clicks)}
      </KpiCard>
      <KpiCard icon={<Eye className="h-4 w-4 text-blue-500" />} label="חשיפות">
        {formatNumber(totals.impressions)}
      </KpiCard>
      <KpiCard
        icon={<Target className="h-4 w-4 text-green-500" />}
        label="CTR ממוצע"
      >
        {formatGscCtrPercent(totals.avgCtr) ?? "—"}
      </KpiCard>
      <KpiCard
        icon={<Award className="h-4 w-4 text-amber-500" />}
        label="ביטויים בעמוד הראשון"
        footnote={`מתוך ${formatNumber(totals.totalQueries)} ביטויים`}
      >
        {formatNumber(totals.firstPageQueries)}
      </KpiCard>
    </div>
  );
}

/** One KPI under its icon and label. */
function KpiCard({
  icon,
  label,
  footnote,
  children,
}: {
  icon: ReactNode;
  label: string;
  footnote?: string;
  children: ReactNode;
}) {
  return (
    <Card>
      <CardContent className="pt-4">
        <div className="flex items-center gap-2">
          {icon}
          <span className="text-sm text-muted-foreground">{label}</span>
        </div>
        <p className="text-2xl font-bold mt-1">{children}</p>
        {footnote && (
          <p className="text-xs text-muted-foreground">{footnote}</p>
        )}
      </CardContent>
    </Card>
  );
}
