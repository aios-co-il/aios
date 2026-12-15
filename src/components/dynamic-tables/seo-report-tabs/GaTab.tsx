import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { resolveAnalyticsReportMode } from "@/lib/analyticsReportMode";
import { GoogleAnalyticsDashboard } from "../GoogleAnalyticsDashboard";
import { GaConnectionCard } from "./GaConnectionCard";
import type { GaRecord } from "./gaRecords";
import type { LinkedTable } from "./seoTableLinks";

/** The table list shape resolveAnalyticsReportMode reads. */
type ReportModeTables = Parameters<
  typeof resolveAnalyticsReportMode
>[0]["tables"];

/** Props for {@link GaTab}. */
interface GaTabProps {
  gaTables: Array<LinkedTable>;
  selectedId: string;
  onSelect: (id: string) => void;
  onCreate: () => void;
  gaRecords: Array<GaRecord>;
  syncPending: boolean;
  onSync: (tableId: string) => void;
}

/** The Analytics tab: the connection card, then the dashboard or an empty state. */
export function GaTab(props: GaTabProps) {
  const { gaTables, selectedId, syncPending, onSync } = props;
  return (
    <div className="space-y-3">
      <GaConnectionCard
        gaTables={gaTables}
        selectedId={selectedId}
        onSelect={props.onSelect}
        onCreate={props.onCreate}
        syncPending={syncPending}
        onSync={() => onSync(selectedId)}
      />
      {selectedId && props.gaRecords && props.gaRecords.length > 0 ? (
        <GoogleAnalyticsDashboard
          records={props.gaRecords}
          tableId={selectedId}
          defaultReportMode={resolveAnalyticsReportMode({
            tableMode: (
              gaTables.find((t) => t.id === selectedId)
                ?.integration_settings as
                { default_report_mode?: string } | undefined
            )?.default_report_mode,
            tables: gaTables as ReportModeTables,
          })}
        />
      ) : selectedId ? (
        <Card>
          <CardContent className="p-8 text-center text-muted-foreground space-y-3">
            {syncPending ? (
              <div className="flex items-center justify-center gap-2">
                <RefreshCw className="h-5 w-5 animate-spin" />
                <span>מסנכרן נתוני Analytics...</span>
              </div>
            ) : (
              <>
                <p>אין נתונים זמינים עבור חשבון Analytics זה</p>
                <Button
                  variant="outline"
                  onClick={() => onSync(selectedId)}
                  className="gap-2"
                >
                  <RefreshCw className="h-4 w-4" />
                  סנכרן נתונים
                </Button>
              </>
            )}
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-8 text-center text-muted-foreground">
            בחר חשבון Analytics כדי להציג נתונים
          </CardContent>
        </Card>
      )}
    </div>
  );
}
