import {
  type CampaignTableLike,
  PULSE_CRITICAL_ALERT_TYPES,
} from "./sync-tables.ts";

const ALERT_TYPE_LABELS: Record<string, string> = {
  campaign_stopped: "קמפיין נעצר",
  ad_disapproved: "מודעה נדחתה",
  account_disabled: "חשבון הפרסום הושבת או הוגבל",
  ad_account_billing_issue: "בעיית חיוב בחשבון הפרסום",
  no_live_ads: "אין מודעה באוויר",
  campaign_with_issues: "תקלה בקמפיין",
  cpl_spike: "עלות לליד (CPL) חורגת",
};

export type CampaignAlertLike = {
  alert_type?: string | null;
  severity?: string | null;
  client_id?: string | null;
  ad_account_id?: string | null;
  campaign_id?: string | null;
  campaign_name?: string | null;
};

/** Client an alert can be attributed to. */
export type PulseAlertClient = {
  clientId: string;
  clientName?: string | null;
  adAccountIds: Array<string>;
  /** Alerts are only reported for clients whose campaign table is still active. */
  hasActiveCampaignTable: boolean;
};

export type PulseCriticalIssue = {
  clientId: string;
  clientName: string | null;
  alertType: string;
  label: string;
  campaignName: string | null;
};

/** Meta reports `act_123`; table settings often store the bare id. */
export function normalizeAdAccountId(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }
  const trimmed = value.trim().replace(/^act_/i, "");
  return trimmed ? trimmed : null;
}

/** Every ad-account id configured on a client's campaign tables. */
export function clientAdAccountIds(
  tables: Array<CampaignTableLike>,
): Array<string> {
  const ids = new Set<string>();
  for (const table of tables) {
    const settings = table.integration_settings || {};
    for (const key of [
      "ad_account_id",
      "account_id",
      "meta_account_id",
      "customer_id",
    ]) {
      const id = normalizeAdAccountId(settings[key]);
      if (id) {
        ids.add(id);
      }
    }
  }
  return Array.from(ids);
}

/** True for an alert type listed as critical or a critical severity. */
function isCriticalAlert(alert: CampaignAlertLike): boolean {
  const type = String(alert.alert_type || "");
  if ((PULSE_CRITICAL_ALERT_TYPES as ReadonlyArray<string>).includes(type)) {
    return true;
  }
  return String(alert.severity || "") === "critical";
}

/**
 * Attribute open critical campaign alerts to clients.
 *
 * Meta's monitor records the ad account but usually no client_id, so fall back to
 * matching on ad account. An alert that cannot be tied to a client with an active
 * campaign table is dropped rather than reported against the wrong client.
 */
export function selectPulseCriticalAlerts(
  alerts: Array<CampaignAlertLike>,
  clients: Array<PulseAlertClient>,
): Array<PulseCriticalIssue> {
  const byClientId = new Map<string, PulseAlertClient>();
  const byAdAccount = new Map<string, PulseAlertClient>();
  for (const client of clients) {
    byClientId.set(client.clientId, client);
    for (const adAccountId of client.adAccountIds) {
      if (!byAdAccount.has(adAccountId)) {
        byAdAccount.set(adAccountId, client);
      }
    }
  }

  const issues: Array<PulseCriticalIssue> = [];
  const seen = new Set<string>();
  for (const alert of alerts) {
    if (!isCriticalAlert(alert)) {
      continue;
    }
    const adAccountId = normalizeAdAccountId(alert.ad_account_id);
    const client =
      (alert.client_id ? byClientId.get(alert.client_id) : undefined) ??
      (adAccountId ? byAdAccount.get(adAccountId) : undefined);
    if (!client || !client.hasActiveCampaignTable) {
      continue;
    }

    const alertType = String(alert.alert_type || "alert");
    const campaignName = alert.campaign_name || alert.campaign_id || null;
    const key = `${client.clientId}|${alertType}|${campaignName ?? ""}`;
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    issues.push({
      clientId: client.clientId,
      clientName: client.clientName || null,
      alertType,
      label: ALERT_TYPE_LABELS[alertType] || alertType,
      campaignName,
    });
  }
  return issues.sort((a, b) =>
    (a.clientName || "").localeCompare(b.clientName || "", "he"),
  );
}

/** Stopped-campaign alerts per client id. */
export function countStoppedCampaignsByClient(
  issues: Array<PulseCriticalIssue>,
): Map<string, number> {
  const counts = new Map<string, number>();
  for (const issue of issues) {
    if (issue.alertType !== "campaign_stopped") {
      continue;
    }
    counts.set(issue.clientId, (counts.get(issue.clientId) || 0) + 1);
  }
  return counts;
}
