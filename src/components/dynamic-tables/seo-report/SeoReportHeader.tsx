import { format } from "date-fns";
import { he } from "date-fns/locale";
import { Calendar, Globe, Loader2, PlusCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { SeoReportDialogState } from "./useSeoReportDialog";

/** The report's domain (with a picker when there are several), date and actions. */
export function SeoReportHeader({ state }: { state: SeoReportDialogState }) {
  const { domain, reportData, actions } = state;
  const { latestReport } = domain;
  return (
    <div className="flex items-center justify-between flex-wrap gap-2">
      <div className="flex items-center gap-3 flex-wrap">
        <Globe className="h-5 w-5 text-primary" />
        {domain.availableDomains.length > 1 ? (
          <select
            value={domain.selectedDomain}
            onChange={(e) => domain.setSelectedDomain(e.target.value)}
            className="font-semibold text-lg bg-transparent border border-input rounded-md px-2 py-1 cursor-pointer hover:bg-accent"
          >
            {domain.availableDomains.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        ) : (
          <span className="font-semibold text-lg">
            {reportData?.domain || latestReport?.domain}
          </span>
        )}
        {reportData?.project_name && (
          <Badge variant="outline">{reportData.project_name}</Badge>
        )}
      </div>
      <div className="flex items-center gap-2">
        <Button
          size="sm"
          variant="outline"
          onClick={actions.handleCreateTable}
          disabled={actions.isCreatingTable}
          className="gap-1.5"
        >
          {actions.isCreatingTable ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <PlusCircle className="h-4 w-4" />
          )}
          צור כטבלה
        </Button>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Calendar className="h-4 w-4" />
          {latestReport &&
            format(new Date(latestReport.received_at), "dd MMMM yyyy", {
              locale: he,
            })}
          <Badge variant="secondary">
            {state.sources.reports.length} דוחות
          </Badge>
        </div>
      </div>
    </div>
  );
}
