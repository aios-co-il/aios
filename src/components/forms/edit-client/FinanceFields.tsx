import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { ExpensesList } from "./ExpensesList";
import type { EditClientState } from "./useEditClientDialog";

/** The retainer and budget fields with the month's expenses. */
export function FinanceFields({ s }: { s: EditClientState }) {
  const { form, getFieldLabel } = s;
  const { financeFieldsReadOnly, displayedFinanceExpenses } = s.finance;
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-4">
        <FormField
          control={form.control}
          name="retainer"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{getFieldLabel("retainer", "ריטיינר")} (₪)</FormLabel>
              <FormControl>
                <Input
                  {...field}
                  type="number"
                  disabled={financeFieldsReadOnly}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="monthly_budget"
          render={({ field }) => (
            <FormItem>
              <FormLabel>
                {getFieldLabel("monthly_budget", "תקציב חודשי")} (₪)
              </FormLabel>
              <FormControl>
                <Input
                  {...field}
                  type="number"
                  disabled={financeFieldsReadOnly}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>

      {displayedFinanceExpenses.length > 0 && (
        <ExpensesList displayedFinanceExpenses={displayedFinanceExpenses} />
      )}
    </div>
  );
}
