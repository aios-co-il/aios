/* eslint-disable @typescript-eslint/no-explicit-any -- rows come untyped from several lists */
import { FormLabel } from "@/components/ui/form";
import type { ClientExpense } from "./types";

/** The month's expenses under the finance fields. */
export function ExpensesList({
  displayedFinanceExpenses,
}: {
  displayedFinanceExpenses: Array<ClientExpense>;
}) {
  return (
    <div className="rounded-md border bg-muted/30 p-3 space-y-2">
      <FormLabel>הוצאות החודש</FormLabel>
      {displayedFinanceExpenses.map((expense: any) => (
        <div
          key={expense.id}
          className="flex items-center justify-between text-sm"
        >
          <span className="text-muted-foreground">
            {expense.category || "הוצאה"} ·{" "}
            {new Date(expense.date).toLocaleDateString("he-IL")}
            {expense._auto && <span className="text-xs mr-1">(אוטומטי)</span>}
          </span>
          <span className="font-medium text-destructive">
            ₪{Number(expense.amount || 0).toLocaleString("he-IL")}
          </span>
        </div>
      ))}
    </div>
  );
}
