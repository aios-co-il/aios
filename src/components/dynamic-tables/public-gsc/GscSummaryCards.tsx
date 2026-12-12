import type { ReactNode } from "react";
import { Award, Eye, MousePointerClick, Target } from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";
import { formatGscCount } from "@/lib/gscFormat";

interface GscSummaryCardsProps {
  totals: {
    clicks: number;
    impressions: number;
    avgCtr: number;
    firstPageQueries: number;
    totalQueries: number;
  };
}

/** Clicks, impressions, average CTR and first-page queries of the window. */
export function GscSummaryCards({ totals }: GscSummaryCardsProps) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
      <SummaryCard
        icon={<MousePointerClick className="h-3 w-3" />}
        label="קליקים"
      >
        {formatGscCount(totals.clicks)}
      </SummaryCard>
      <SummaryCard icon={<Eye className="h-3 w-3" />} label="חשיפות">
        {formatGscCount(totals.impressions)}
      </SummaryCard>
      <SummaryCard icon={<Target className="h-3 w-3" />} label="CTR ממוצע">
        {(totals.avgCtr * 100).toFixed(2)}%
      </SummaryCard>
      <SummaryCard
        icon={<Award className="h-3 w-3" />}
        label="ביטויים בעמוד 1"
        footnote={`מתוך ${totals.totalQueries}`}
      >
        {totals.firstPageQueries}
      </SummaryCard>
    </div>
  );
}

/** One summary figure under its icon and label. */
function SummaryCard({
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
      <CardContent className="p-4">
        <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
          {icon} {label}
        </div>
        <div className="text-2xl font-bold">{children}</div>
        {footnote && (
          <div className="text-xs text-muted-foreground">{footnote}</div>
        )}
      </CardContent>
    </Card>
  );
}
