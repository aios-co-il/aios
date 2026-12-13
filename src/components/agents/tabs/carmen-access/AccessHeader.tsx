import type { UseMutationResult } from "@tanstack/react-query";
import { Loader2, RefreshCw, Save, Shield } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

type Action = Pick<
  UseMutationResult<unknown, Error, void>,
  "mutate" | "isPending"
>;

/** Title, approved-identity count and the sync and save buttons. */
export function AccessHeader({
  agentName,
  approvedCount,
  syncManusGroups,
  importFromAutomation,
  canImport,
  save,
}: {
  agentName: string;
  approvedCount: number;
  syncManusGroups: Action;
  importFromAutomation: Action;
  canImport: boolean;
  save: Action;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div className="space-y-1 text-right flex-1">
        <h2 className="text-lg font-semibold flex items-center gap-2 justify-end">
          <Shield className="h-5 w-5 text-purple-500 shrink-0" />
          הרשאות שיחה — {agentName}
        </h2>
        <p className="text-sm text-muted-foreground">
          מי מדבר עם כרמן, איפה (פרטי / קבוצה / Command Center), ומה מותר לבקש
          מסוכני פיתוח.
          {approvedCount > 0 && (
            <Badge variant="outline" className="mr-2">
              {approvedCount} זהויות מאושרות
            </Badge>
          )}
        </p>
      </div>
      <div className="flex flex-wrap gap-2 justify-end shrink-0">
        <Button
          variant="outline"
          size="sm"
          onClick={() => syncManusGroups.mutate()}
          disabled={syncManusGroups.isPending}
          className="gap-1"
        >
          {syncManusGroups.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <RefreshCw className="h-4 w-4" />
          )}
          סנכרן קבוצות מ-Manus
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => importFromAutomation.mutate()}
          disabled={importFromAutomation.isPending || !canImport}
          className="gap-1"
        >
          <RefreshCw className="h-4 w-4" /> סנכרן מאוטומציה
        </Button>
        <Button
          size="sm"
          onClick={() => save.mutate()}
          disabled={save.isPending}
          className="gap-1"
        >
          {save.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          שמור הרשאות
        </Button>
      </div>
    </div>
  );
}
