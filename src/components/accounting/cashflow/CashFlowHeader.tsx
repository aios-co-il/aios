import { ChevronLeft, ChevronRight, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { monthKey, monthLabel, shiftMonth } from "./cashflowFormat";

/** Month navigation and the CSV export. */
export function CashFlowHeader({
  selectedMonth,
  onMonthChange,
  onExport,
}: {
  selectedMonth: string;
  onMonthChange: (month: string) => void;
  onExport: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-2 flex-wrap">
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="icon"
          onClick={() => onMonthChange(shiftMonth(selectedMonth, -1))}
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
        <div className="px-3 py-1.5 rounded-md border bg-muted/30 font-medium min-w-[160px] text-center">
          {monthLabel(selectedMonth)}
        </div>
        <Button
          variant="outline"
          size="icon"
          onClick={() => onMonthChange(shiftMonth(selectedMonth, 1))}
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => onMonthChange(monthKey(new Date()))}
        >
          החודש
        </Button>
      </div>
      <Button variant="outline" size="sm" onClick={onExport}>
        <Download className="h-4 w-4 ml-2" />
        ייצוא CSV
      </Button>
    </div>
  );
}
