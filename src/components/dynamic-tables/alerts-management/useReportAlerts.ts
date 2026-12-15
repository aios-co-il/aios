import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import { supabase } from "@/integrations/supabase/client";
import { requireTenantId } from "@/lib/requireTenantId";

import type { AlertFormData, ReportAlert } from "./alertOptions";

/**
 * A table's alerts (newest first, read while the dialog is open) and their
 * create, update and delete mutations, which toast and refresh the list.
 * `onSaved` runs after a create or update succeeds.
 */
export function useReportAlerts(
  tableId: string,
  open: boolean,
  onSaved: () => void,
) {
  const { tenantId } = useCurrentTenant();
  const queryClient = useQueryClient();

  /** Re-reads the table's alerts after a change. */
  function refresh() {
    queryClient.invalidateQueries({ queryKey: ["report-alerts", tableId] });
  }

  const alertsQuery = useQuery({
    queryKey: ["report-alerts", tableId],
    queryFn: () => fetchAlerts(tableId),
    enabled: !!tableId && open,
  });

  const createMutation = useMutation({
    mutationFn: async (data: AlertFormData) => {
      const { error } = await supabase.from("report_alerts").insert({
        tenant_id: requireTenantId(tenantId),
        table_id: tableId,
        ...data,
      });
      if (error) {
        throw error;
      }
    },
    onSuccess: () => {
      refresh();
      toast.success("התראה נוצרה בהצלחה");
      onSaved();
    },
    onError: (error: Error) => {
      console.error("Report alert creation failed:", error.message);
      toast.error("שגיאה ביצירת התראה");
    },
  });

  const updateMutation = useMutation({
    mutationFn: async (input: { id: string; data: Partial<AlertFormData> }) => {
      const { error } = await supabase
        .from("report_alerts")
        .update(input.data)
        .eq("id", input.id);
      if (error) {
        throw error;
      }
    },
    onSuccess: () => {
      refresh();
      toast.success("התראה עודכנה בהצלחה");
      onSaved();
    },
    onError: () => {
      toast.error("שגיאה בעדכון התראה");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("report_alerts")
        .delete()
        .eq("id", id);
      if (error) {
        throw error;
      }
    },
    onSuccess: () => {
      refresh();
      toast.success("התראה נמחקה");
    },
    onError: () => {
      toast.error("שגיאה במחיקת התראה");
    },
  });

  return { alertsQuery, createMutation, updateMutation, deleteMutation };
}

/** A table's alerts, newest first. */
async function fetchAlerts(tableId: string): Promise<Array<ReportAlert>> {
  const { data, error } = await supabase
    .from("report_alerts")
    .select("*")
    .eq("table_id", tableId)
    .order("created_at", { ascending: false });
  if (error) {
    throw error;
  }
  return data as Array<ReportAlert>;
}
