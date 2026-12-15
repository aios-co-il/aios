import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";

import { AlertCard } from "./active-alerts/AlertCard";
import { findTriggeredAlerts } from "./active-alerts/triggeredAlerts";
import type {
  AlertIntegrationSettings,
  AlertRecord,
  ReportAlert,
} from "./active-alerts/types";

interface ActiveAlertsProps {
  tableId: string;
  records: Array<AlertRecord>;
  integrationSettings?: AlertIntegrationSettings;
}

/** Banners for a table's active report alerts that its rows trigger. */
export function ActiveAlerts({
  tableId,
  records,
  integrationSettings,
}: ActiveAlertsProps) {
  const { data: alerts = [] } = useQuery({
    queryKey: ["report-alerts", tableId],
    queryFn: () => fetchActiveAlerts(tableId),
    enabled: !!tableId,
  });

  const triggeredAlerts = useMemo(
    () => findTriggeredAlerts(alerts, records, integrationSettings, new Date()),
    [alerts, records, integrationSettings],
  );

  if (triggeredAlerts.length === 0) {
    return null;
  }

  return (
    <div className="space-y-2 mb-4">
      {triggeredAlerts.map((item, index) => (
        <AlertCard
          key={`${item.alert.id}-${item.campaignId ?? index}`}
          {...item}
        />
      ))}
    </div>
  );
}

/** A table's active alerts. */
async function fetchActiveAlerts(tableId: string): Promise<Array<ReportAlert>> {
  const { data, error } = await supabase
    .from("report_alerts")
    .select("*")
    .eq("table_id", tableId)
    .eq("is_active", true);
  if (error) {
    throw error;
  }
  return data as Array<ReportAlert>;
}
