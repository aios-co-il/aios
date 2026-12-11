import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";

import type {
  AlertIntegrationSettings,
  AlertRecord,
  ReportAlert,
} from "./active-alerts/types";
import { CardAlertBadges } from "./card-alerts/CardAlertBadges";
import { findCardAlerts } from "./card-alerts/cardTriggers";

interface TableCardAlertsProps {
  tableId: string;
  integrationSettings?: AlertIntegrationSettings;
}

/** A table card's alert badges, over the table's last 30 days of rows. */
export function TableCardAlerts({
  tableId,
  integrationSettings,
}: TableCardAlertsProps) {
  const { data: alerts = [] } = useQuery({
    queryKey: ["report-alerts", tableId],
    queryFn: () => fetchActiveAlerts(tableId),
    enabled: !!tableId,
  });

  const { data: records = [] } = useQuery({
    queryKey: ["crm-records-mini", tableId],
    queryFn: () => fetchRecentRecords(tableId),
    enabled: !!tableId && alerts.length > 0,
    staleTime: 5 * 60 * 1000,
  });

  const triggeredAlerts = useMemo(
    () => findCardAlerts(alerts, records, integrationSettings, new Date()),
    [alerts, records, integrationSettings],
  );

  if (triggeredAlerts.length === 0) {
    return null;
  }
  return <CardAlertBadges alerts={triggeredAlerts} />;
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

/** The table's last 30 days of rows; none without a session or on a failed read. */
async function fetchRecentRecords(
  tableId: string,
): Promise<Array<AlertRecord>> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) {
    return [];
  }
  const response = await supabase.functions.invoke(
    `crm-records?table_id=${tableId}&date_filter=last_30_days`,
    { method: "GET" },
  );
  if (response.error) {
    return [];
  }
  return Array.isArray(response.data)
    ? (response.data as Array<AlertRecord>)
    : [];
}
