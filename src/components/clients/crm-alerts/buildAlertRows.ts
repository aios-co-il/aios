import { differenceInDays } from "date-fns";
import {
  calculateHealthScore,
  type FlagKey,
  type HealthInput,
} from "@/lib/healthScore";

export interface CrmAlertsClientRow {
  id: string;
  name: string;
  tier?: string | null;
  services?: Array<string> | null;
}

export interface CrmAlertsCommLogRow {
  client_id: string;
  status: string | null;
  created_at: string;
}

export interface CrmAlertsSeoUpdateRow {
  client_id: string;
  month: string;
  status: string;
}

export interface CrmAlertRow extends CrmAlertsClientRow {
  score: number;
  overallStatus: string;
  flags: Array<FlagKey>;
  daysSinceComm: number | null;
  communicationStatus: string | null;
}

/** Yellow/red clients sorted by ascending health score. */
export function buildCrmAlertRows(
  clients: Array<CrmAlertsClientRow>,
  commLogs: Array<CrmAlertsCommLogRow>,
  seoUpdates: Array<CrmAlertsSeoUpdateRow>,
): Array<CrmAlertRow> {
  return clients
    .map((c) => {
      const latestComm = commLogs.find((l) => l.client_id === c.id) ?? null;
      const daysSinceComm = latestComm
        ? differenceInDays(new Date(), new Date(latestComm.created_at))
        : null;
      const seoHistory = seoUpdates
        .filter((s) => s.client_id === c.id)
        .slice(0, 3)
        .map((s) => s.status as "up" | "stable" | "down");
      const result = calculateHealthScore({
        communicationStatus: (latestComm?.status ??
          null) as HealthInput["communicationStatus"],
        daysSinceLastCommunication: daysSinceComm,
        services: c.services ?? [],
        performanceChangePct: null,
        daysSinceLastCampaignTouch: null,
        seoHistory,
      });
      return {
        ...c,
        score: result.score,
        overallStatus: result.status,
        flags: result.flags,
        daysSinceComm,
        communicationStatus: latestComm?.status ?? null,
      };
    })
    .filter((c) => c.overallStatus !== "green")
    .sort((a, b) => a.score - b.score);
}
