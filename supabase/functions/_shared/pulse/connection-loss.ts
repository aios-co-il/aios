/**
 * Which pulse connection_lost findings are a real connection loss (AIO-226).
 * Only these may go out on Shabbat; a connection_lost made only of
 * single-campaign issues (a stopped campaign, a disapproved ad) waits.
 */
import type {
  CriticalIssueLike,
  PulseInstantAlertCandidate,
  PulseSnapshotAlertInput,
} from "../pulse-instant-alerts.ts";
import { isShabbatCriticalAlert } from "../shabbat/critical-alerts.ts";
import { connectionLostFingerprint } from "./instant-alert-fingerprint.ts";

/**
 * True for a stale or missing sync, no connected campaign table, or an open
 * account-level stop/disable among the client's critical campaign issues.
 */
export function isRealConnectionLoss(
  flags: Array<string>,
  statusNoData: boolean,
  criticalIssues: Array<{ alertType?: string | null }>,
): boolean {
  return (
    flags.some(isLostConnectionFlag) ||
    isNoDataWithoutTable(statusNoData, flags) ||
    criticalIssues.some((issue) => isShabbatCriticalAlert(issue.alertType))
  );
}

/** A snapshot flag that says the data source itself is gone. */
export function isLostConnectionFlag(flag: string): boolean {
  return flag.includes("אין טבלת קמפיין") || flag.includes("סנכרון ישן");
}

/** A no_data status with no connected campaign table behind it. */
export function isNoDataWithoutTable(
  statusNoData: boolean,
  flags: Array<string>,
): boolean {
  return statusNoData && flags.some((flag) => flag.includes("אין טבלת"));
}

/** A platform's own stop, as the alert line names it. */
function criticalIssueLabel(issue: CriticalIssueLike): string {
  if (issue.alertType === "campaign_stopped") {
    return "קמפיין הושהה/נעצר";
  }
  if (issue.alertType === "ad_disapproved") {
    return "מודעה לא מאושרת";
  }
  return issue.label || "בעיית קמפיין";
}

/**
 * The client's connection_lost alert, or null. Critical only, it is made of
 * the platform's own stops (billing, disabled account, disapproved ad,
 * stopped campaign); a stale sync or a missing or switched-off table stays on
 * the dashboard. Otherwise those flags and a no_data status without a table
 * join it, as one "source" issue whatever their text.
 */
export function clientConnectionCandidate(
  snapshot: PulseSnapshotAlertInput,
  clientName: string,
  critical: Array<CriticalIssueLike>,
  criticalOnly: boolean,
): PulseInstantAlertCandidate | null {
  const flags = Array.isArray(snapshot.flags)
    ? snapshot.flags.filter(Boolean)
    : [];
  const statusNoData =
    !criticalOnly &&
    (snapshot.status === "no_data" ||
      snapshot.lead_goal_status === "no_data" ||
      snapshot.ecommerce_goal_status === "no_data");
  const connectionFlags = criticalOnly
    ? []
    : flags.filter(
        (flag) =>
          isLostConnectionFlag(flag) ||
          flag.includes("קמפיין נעצר") ||
          flag.includes("קמפיינים נעצרו"),
      );
  const criticalLabels = critical.map(criticalIssueLabel);
  const hasIssue =
    connectionFlags.length > 0 ||
    criticalLabels.length > 0 ||
    isNoDataWithoutTable(statusNoData, flags);
  if (!hasIssue) {
    return null;
  }
  const issueKeys = critical.map(
    (issue) => `${issue.alertType ?? ""}=${issue.campaignName ?? ""}`,
  );
  if (connectionFlags.length > 0 || isNoDataWithoutTable(statusNoData, flags)) {
    issueKeys.push("source");
  }
  const detail = [
    ...connectionFlags.slice(0, 2),
    ...criticalLabels.slice(0, 2),
  ].filter(Boolean);
  return {
    client_id: snapshot.client_id,
    client_name: clientName,
    rule_type: "connection_lost",
    fingerprint: connectionLostFingerprint(snapshot.client_id, issueKeys),
    shabbat_critical: isRealConnectionLoss(
      connectionFlags,
      statusNoData,
      critical,
    ),
    line: `${clientName} — ${
      detail.length ? detail.join(" · ") : "דוח מנותק / חשבון לא פעיל"
    }`,
  };
}
