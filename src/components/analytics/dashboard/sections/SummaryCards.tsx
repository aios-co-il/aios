import type { ReactNode } from "react";
import { ArrowDown, Clock, TrendingUp, Users } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ComparisonBadge } from "../../ComparisonBadge";
import { formatDuration } from "../display";
import type { ComparisonSummary, SessionSummary } from "../summarize";

type StatCardProps = {
  title: ReactNode;
  icon: ReactNode;
  value: ReactNode;
  badge: ReactNode;
};

/** One summary figure with its icon and optional comparison badge. */
function StatCard({ title, icon, value, badge }: StatCardProps) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        {icon}
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{value}</div>
        {badge}
      </CardContent>
    </Card>
  );
}

type SummaryCardsProps = {
  summary: SessionSummary;
  comparison: ComparisonSummary | null;
  compareEnabled: boolean;
};

/** Sessions, average duration, pages per session and bounce rate. */
export function SummaryCards({
  summary,
  comparison,
  compareEnabled,
}: SummaryCardsProps) {
  const previous = compareEnabled && comparison ? comparison : null;
  const iconClass = "h-4 w-4 text-muted-foreground";
  return (
    <div className="grid gap-4 md:grid-cols-4">
      <StatCard
        title={'סה"כ סשנים'}
        icon={<Users className={iconClass} />}
        value={summary.totalSessions}
        badge={
          previous && (
            <ComparisonBadge
              current={summary.totalSessions}
              previous={previous.totalSessions}
              className="mt-1"
            />
          )
        }
      />
      <StatCard
        title="זמן שהייה ממוצע"
        icon={<Clock className={iconClass} />}
        value={formatDuration(summary.avgDuration)}
        badge={
          previous && (
            <ComparisonBadge
              current={summary.avgDuration}
              previous={previous.avgDuration}
              className="mt-1"
            />
          )
        }
      />
      <StatCard
        title="דפים לסשן"
        icon={<TrendingUp className={iconClass} />}
        value={summary.avgPages}
        badge={
          previous && (
            <ComparisonBadge
              current={parseFloat(summary.avgPages)}
              previous={previous.avgPages}
              className="mt-1"
            />
          )
        }
      />
      <StatCard
        title="שיעור נטישה"
        icon={<ArrowDown className={iconClass} />}
        value={`${summary.bounceRate}%`}
        badge={
          previous && (
            <ComparisonBadge
              current={summary.bounceRate}
              previous={previous.bounceRate}
              reverseColors // Lower bounce rate is better
              className="mt-1"
            />
          )
        }
      />
    </div>
  );
}
