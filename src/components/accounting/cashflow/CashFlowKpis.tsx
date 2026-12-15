import type { ReactNode } from "react";
import { AlertTriangle, TrendingDown, TrendingUp } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { fmt } from "./cashflowFormat";
import type { CashFlowTotals } from "./cashflowTypes";

/** A warning when the month is expected to lose money, and the four totals. */
export function CashFlowKpis({ totals }: { totals: CashFlowTotals }) {
  return (
    <>
      {totals.expectedIncome - totals.expectedExpense < 0 && (
        <div className="flex items-center gap-2 p-3 rounded-md bg-destructive/10 border border-destructive/30 text-destructive">
          <AlertTriangle className="h-5 w-5" />
          <span className="text-sm font-medium">
            תזרים צפוי שלילי החודש: הוצאות ({fmt(totals.expectedExpense)}) עולות
            על הכנסות ({fmt(totals.expectedIncome)})
          </span>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KPI
          label="הכנסות צפויות"
          value={totals.expectedIncome}
          icon={<TrendingUp className="h-4 w-4" />}
          color="text-blue-600"
        />
        <KPI
          label="הכנסות בפועל"
          value={totals.actualIncome}
          icon={<TrendingUp className="h-4 w-4" />}
          color="text-green-600"
        />
        <KPI
          label="הוצאות צפויות"
          value={totals.expectedExpense}
          icon={<TrendingDown className="h-4 w-4" />}
          color="text-orange-600"
        />
        <KPI
          label="הוצאות בפועל"
          value={totals.actualExpense}
          icon={<TrendingDown className="h-4 w-4" />}
          color="text-red-600"
        />
      </div>
    </>
  );
}

/** One total with its icon. */
function KPI({
  label,
  value,
  icon,
  color,
}: {
  label: string;
  value: number;
  icon: ReactNode;
  color: string;
}) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-center justify-between">
          <div className="text-sm text-muted-foreground">{label}</div>
          <div className={color}>{icon}</div>
        </div>
        <div className={`text-2xl font-bold mt-1 ${color}`}>{fmt(value)}</div>
      </CardContent>
    </Card>
  );
}
