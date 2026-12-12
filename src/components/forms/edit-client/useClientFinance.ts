/* eslint-disable @typescript-eslint/no-explicit-any -- client rows come untyped from several lists */
import { useQuery } from "@tanstack/react-query";
import { addMonths, format, startOfMonth } from "date-fns";
import { useEffect, useMemo } from "react";
import type { UseFormReturn } from "react-hook-form";
import { supabase } from "@/integrations/supabase/client";
import { useUserPermissions } from "@/hooks/useUserPermissions";
import type { ClientFormValues } from "./schema";
import { withSeoExpense } from "./seoExpense";

/** Who may see or edit the retainer and budget, their values and the month's expenses. */
export function useClientFinance(
  client: any,
  tenantId: string | null,
  open: boolean,
  financeExpenseMonth: string | undefined,
  form: UseFormReturn<ClientFormValues>,
) {
  const { canViewFinance, canEditFinance } = useUserPermissions();
  const showFinanceFields = canViewFinance();
  const financeFieldsReadOnly = !canEditFinance();

  // Fetch tenant-specific financial data
  const { data: financialData } = useQuery({
    queryKey: ["client-financial-data", client?.id, tenantId],
    queryFn: async () => {
      if (!client?.id || !tenantId) {
        return null;
      }
      const { data, error } = await supabase
        .from("client_tenant_financial_data")
        .select("*")
        .eq("client_id", client.id)
        .eq("tenant_id", tenantId)
        .maybeSingle();
      if (error && error.code !== "PGRST116") {
        throw error;
      }
      return data;
    },
    enabled: !!client?.id && !!tenantId && open,
  });

  const { data: clientFinanceExpenses = [] } = useQuery({
    queryKey: [
      "client-finance-expenses",
      client?.id,
      tenantId,
      financeExpenseMonth,
    ],
    queryFn: async () => {
      if (!client?.id || !tenantId) {
        return [];
      }
      const monthStart = financeExpenseMonth
        ? `${financeExpenseMonth}-01`
        : format(startOfMonth(new Date()), "yyyy-MM-dd");
      const nextMonthStart = format(
        addMonths(new Date(monthStart), 1),
        "yyyy-MM-dd",
      );

      const { data, error } = await supabase
        .from("finance")
        .select("id, amount, category, notes, date")
        .eq("client_id", client.id)
        .eq("tenant_id", tenantId)
        .eq("type", "expense")
        .gte("date", monthStart)
        .lt("date", nextMonthStart)
        .order("date", { ascending: false });

      if (error) {
        throw error;
      }
      return data || [];
    },
    enabled: !!client?.id && !!tenantId && open && showFinanceFields,
  });

  const displayedFinanceExpenses = useMemo(
    () => withSeoExpense(client, clientFinanceExpenses, financeExpenseMonth),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- same inputs as before the split
    [
      clientFinanceExpenses,
      client?.is_seo_client,
      client?.services,
      client?.id,
      financeExpenseMonth,
    ],
  );

  // Update financial fields when financialData is loaded
  // IMPORTANT: depend on stable primitives only — depending on `client` (a new
  // object reference on every parent refetch) caused form.setValue to fire on
  // every keystroke-triggered invalidation, blurring inputs (e.g. website).
  useEffect(() => {
    if (financialData) {
      form.setValue("retainer", financialData.retainer?.toString() || "");
      form.setValue(
        "monthly_budget",
        financialData.monthly_budget?.toString() || "",
      );
    } else {
      form.setValue("retainer", client.retainer?.toString() || "");
      form.setValue("monthly_budget", client.monthly_budget?.toString() || "");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [financialData?.retainer, financialData?.monthly_budget, client.id]);

  return {
    canEditFinance,
    showFinanceFields,
    financeFieldsReadOnly,
    displayedFinanceExpenses,
  };
}
