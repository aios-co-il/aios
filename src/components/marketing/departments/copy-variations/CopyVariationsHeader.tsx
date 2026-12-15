import { Badge } from "@/components/ui/badge";
import { PenLine } from "lucide-react";

/** Panel title with the approved count and a one-line hint. */
export function CopyVariationsHeader({
  approvedCount,
}: {
  approvedCount: number;
}) {
  return (
    <div className="flex items-center justify-between gap-3 border-b px-4 py-2">
      <div className="min-w-0">
        <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
          <PenLine className="h-3.5 w-3.5" />
          <span>וריאציות קופי</span>
          {approvedCount > 0 && (
            <Badge variant="secondary" className="font-normal">
              {approvedCount} אושרו
            </Badge>
          )}
        </div>
        <p className="mt-0.5 text-[11px] text-muted-foreground">
          כל וריאציה נכתבת מקונספט. עיפרון לעריכה, פח למחיקה
        </p>
      </div>
    </div>
  );
}
