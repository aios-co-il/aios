/* eslint-disable @typescript-eslint/no-explicit-any -- loose snapshot and keyword rows */
import { Card, CardContent } from "@/components/ui/card";
import { buildSnapshotMetrics } from "./snapshot-cards/snapshotMetrics";

interface SeoSnapshotCardsProps {
  snapshot: Record<string, any>;
  prevMonth: Record<string, any>;
  campaignStart: Record<string, any>;
  /** Latest GA organic sessions (current month) — overrides Ahrefs org_traffic */
  gaOrganicSessions?: number | null;
  /** Previous month GA organic sessions */
  gaOrganicSessionsPrev?: number | null;
  /** Live tracked-keyword list — used for Top 3/Top 20 counts */
  trackedKeywords?: Array<any>;
  /** Live organic-keyword list — used as additional input for Top 3/Top 20 counts */
  organicKeywords?: Array<any>;
}

/** The SEO snapshot's headline numbers, one card each. */
export function SeoSnapshotCards(props: SeoSnapshotCardsProps) {
  const metrics = buildSnapshotMetrics(props);
  if (metrics.length === 0) {
    return null;
  }

  return (
    <div className="grid gap-3 grid-cols-2 md:grid-cols-4">
      {metrics.map((metric, idx) => (
        <Card key={idx} className="border-primary/10">
          <CardContent className="p-4 text-center">
            <span className="text-xl mb-1 block">{metric.icon}</span>
            <p className="text-xs text-muted-foreground mb-1">
              {metric.label}
              {metric.gaSource && (
                <span className="ml-1 text-[10px] text-green-600 font-medium">
                  (Analytics)
                </span>
              )}
            </p>
            <p className="text-2xl font-bold text-primary">
              {typeof metric.value === "number"
                ? metric.value.toLocaleString()
                : metric.value}
            </p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
