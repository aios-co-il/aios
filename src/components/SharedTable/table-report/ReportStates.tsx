import type { ComponentProps } from "react";
import { RangeRefusedNotice } from "@/components/reports/ReportHeader/RangeRefusedNotice";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { SharedTableInfo } from "../publicTableApi";
import { SharedReportHeader } from "../SharedReportHeader";

/** The header with its dates over a notice: public-table refused the window. */
export function RangeRefusedReport({
  table,
  dates,
}: {
  table: SharedTableInfo;
  dates: ComponentProps<typeof SharedReportHeader>["dates"];
}) {
  return (
    <div className="min-h-screen bg-background" dir="rtl">
      <div className="w-full max-w-7xl mx-auto p-4 md:p-6 space-y-6">
        {/* Only the last table is kept, so the account buttons wait for an answer. */}
        <SharedReportHeader
          table={table}
          adAccountLinks={undefined}
          dates={dates}
          views={null}
          comparison={null}
        />
        <RangeRefusedNotice />
      </div>
    </div>
  );
}

/** Placeholder while the report loads. */
export function LoadingReport() {
  return (
    <div
      className="min-h-screen bg-background flex items-center justify-center"
      dir="rtl"
    >
      <div className="w-full max-w-6xl mx-auto p-6 space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-96 w-full" />
      </div>
    </div>
  );
}

/** Said when the link is unknown or switched off; a send capture stops on it. */
export function InvalidLink({ detail }: { detail: string }) {
  return (
    <div
      className="min-h-screen bg-background flex items-center justify-center"
      dir="rtl"
      data-snapshot-error={detail || "load_failed"}
    >
      <Card className="w-full max-w-md mx-4">
        <CardContent className="py-12 text-center">
          <p className="text-lg font-semibold mb-2">הקישור אינו תקין</p>
          <p className="text-sm text-muted-foreground">
            קישור השיתוף לא נמצא או שאינו פעיל יותר.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
