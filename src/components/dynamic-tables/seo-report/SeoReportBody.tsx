import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { NewSeoReportCard } from "./NewSeoReportCard";
import { SeoReportView } from "./SeoReportView";
import type { SeoReportDialogState } from "./useSeoReportDialog";

/** Placeholder cards while the client's reports load. */
function SeoReportSkeleton() {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {[1, 2, 3, 4].map((i) => (
        <Card key={i}>
          <CardHeader>
            <Skeleton className="h-5 w-32" />
          </CardHeader>
          <CardContent>
            <Skeleton className="h-16 w-full" />
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

/** The chosen client's area: loading, the new-report form, or the report. */
export function SeoReportBody({ state }: { state: SeoReportDialogState }) {
  const { sources } = state;
  let content = <SeoReportView state={state} />;
  if (sources.reportsLoading) {
    content = <SeoReportSkeleton />;
  } else if (sources.reports.length === 0) {
    content = <NewSeoReportCard state={state} />;
  }
  return <div className="space-y-5">{content}</div>;
}
