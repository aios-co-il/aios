import { FileText, Plus, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

type Props = {
  refreshing: boolean;
  canManage: boolean;
  onRefresh: () => void;
  onCreate: () => void;
};

/** The panel's title with refresh and, for managers, create. */
export function TemplatesHeader({
  refreshing,
  canManage,
  onRefresh,
  onCreate,
}: Props) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h3 className="flex items-center gap-2 font-semibold">
          <FileText className="h-4 w-4 text-emerald-600" />
          תבניות הודעה רשמיות
        </h3>
        <p className="mt-1 text-xs text-muted-foreground">
          יצירה, מעקב אישור ושליחת templates של Meta מחוץ לחלון 24 השעות.
        </p>
      </div>
      <div className="flex gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={onRefresh}
          disabled={refreshing}
        >
          <RefreshCw
            className={`ml-2 h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
          />
          רענן
        </Button>
        {canManage && (
          <Button size="sm" onClick={onCreate}>
            <Plus className="ml-2 h-4 w-4" />
            צור תבנית
          </Button>
        )}
      </div>
    </div>
  );
}
