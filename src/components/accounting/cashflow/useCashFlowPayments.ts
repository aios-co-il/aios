import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { requireTenantId } from "@/lib/requireTenantId";

/** A client's money marked as collected. */
export interface CollectedIncome {
  clientId: string;
  amount: number;
}

/** A supplier slot or client fixed expense marked as paid. */
export interface PaidExpense {
  expenseType: string;
  expenseId: string;
  amount: number;
  name: string;
}

/** Marking the month's money collected or paid, and undoing it. */
export function useCashFlowPayments(
  tenantId: string | null | undefined,
  selectedMonth: string,
  clientName: (clientId: string) => string,
) {
  const qc = useQueryClient();

  /** Refetches the month's collected or paid money. */
  function refresh(key: "cf-income-payments" | "cf-expense-payments") {
    qc.invalidateQueries({ queryKey: [key, tenantId] });
  }

  const markIncome = useMutation({
    mutationFn: async ({ clientId, amount }: CollectedIncome) => {
      const { error } = await supabase.from("income_payments").insert({
        tenant_id: requireTenantId(tenantId),
        client_id: clientId,
        client_name: clientName(clientId),
        amount,
        payment_month: selectedMonth,
        received_at: new Date().toISOString(),
      });
      if (error) {
        throw error;
      }
    },
    onSuccess: () => {
      refresh("cf-income-payments");
      toast.success("נרשם כנגבה");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const unmarkIncome = useMutation({
    mutationFn: (id: string) => deletePayment("income_payments", id),
    onSuccess: () => refresh("cf-income-payments"),
  });

  const markExpense = useMutation({
    mutationFn: async ({
      expenseType,
      expenseId,
      amount,
      name,
    }: PaidExpense) => {
      const { error } = await supabase.from("expense_payments").insert({
        tenant_id: requireTenantId(tenantId),
        expense_type: expenseType,
        expense_id: expenseId,
        expense_name: name,
        amount,
        payment_month: selectedMonth,
        paid_at: new Date().toISOString(),
      });
      if (error) {
        throw error;
      }
    },
    onSuccess: () => {
      refresh("cf-expense-payments");
      toast.success("נרשם כשולם");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const unmarkExpense = useMutation({
    mutationFn: (id: string) => deletePayment("expense_payments", id),
    onSuccess: () => refresh("cf-expense-payments"),
  });

  return {
    markIncome: markIncome.mutate,
    unmarkIncome: unmarkIncome.mutate,
    markExpense: markExpense.mutate,
    unmarkExpense: unmarkExpense.mutate,
  };
}

/** Deletes one collected or paid record. */
async function deletePayment(
  table: "income_payments" | "expense_payments",
  id: string,
) {
  const { error } = await supabase.from(table).delete().eq("id", id);
  if (error) {
    throw error;
  }
}
