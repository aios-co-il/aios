import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import {
  buildCrmAlertRows,
  type CrmAlertRow,
  type CrmAlertsClientRow,
  type CrmAlertsCommLogRow,
  type CrmAlertsSeoUpdateRow,
} from "./buildAlertRows";

export function useCrmAlertsData(): {
  alertRows: Array<CrmAlertRow>;
  tenantId: string | undefined;
} {
  const { tenantId } = useCurrentTenant();

  const { data: clients = [] } = useQuery({
    queryKey: ["crm-alerts-clients", tenantId],
    queryFn: async () => {
      if (!tenantId) {
        return [];
      }
      const { data, error } = await supabase
        .from("clients")
        .select("id, name, tier, services")
        .eq("tenant_id", tenantId)
        .in("status", ["active", "onboarding"]);
      if (error) {
        throw error;
      }
      return (data ?? []) as Array<CrmAlertsClientRow>;
    },
    enabled: !!tenantId,
    staleTime: 60_000,
  });

  const clientIds = clients.map((c) => c.id);

  const { data: commLogs = [] } = useQuery({
    queryKey: ["crm-alerts-comm", clientIds.join(","), tenantId],
    queryFn: async () => {
      if (!clientIds.length || !tenantId) {
        return [];
      }
      const { data, error } = await supabase
        .from("communication_logs")
        .select("client_id, status, created_at")
        .in("client_id", clientIds)
        .eq("tenant_id", tenantId)
        .order("created_at", { ascending: false });
      if (error) {
        throw error;
      }
      return (data ?? []) as Array<CrmAlertsCommLogRow>;
    },
    enabled: clientIds.length > 0 && !!tenantId,
    staleTime: 120_000,
  });

  const { data: seoUpdates = [] } = useQuery({
    queryKey: ["crm-alerts-seo", clientIds.join(","), tenantId],
    queryFn: async () => {
      if (!clientIds.length || !tenantId) {
        return [];
      }
      const { data, error } = await supabase
        .from("seo_monthly_updates")
        .select("client_id, month, status")
        .in("client_id", clientIds)
        .eq("tenant_id", tenantId)
        .order("month", { ascending: false });
      if (error) {
        throw error;
      }
      return (data ?? []) as Array<CrmAlertsSeoUpdateRow>;
    },
    enabled: clientIds.length > 0 && !!tenantId,
    staleTime: 120_000,
  });

  const alertRows = useMemo(
    () => buildCrmAlertRows(clients, commLogs, seoUpdates),
    [clients, commLogs, seoUpdates],
  );

  return { alertRows, tenantId };
}
