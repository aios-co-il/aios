import { Card, CardContent } from "@/components/ui/card";
import type { SnapshotMetric } from "./seoReportSections";

/** The report's headline numbers as a grid of cards. */
export function SnapshotMetricsGrid({
  metrics,
}: {
  metrics: Array<SnapshotMetric>;
}) {
  return (
    <div className="grid gap-3 grid-cols-2 md:grid-cols-4">
      {metrics.map((metric, idx) => (
        <Card key={idx} className="border-primary/10">
          <CardContent className="p-4 text-center">
            <span className="text-xl mb-1 block">{metric.icon}</span>
            <p className="text-xs text-muted-foreground mb-1">{metric.label}</p>
            <p className="text-2xl font-bold text-primary">{metric.value}</p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
