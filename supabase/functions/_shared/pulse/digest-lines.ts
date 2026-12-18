// The shared lines of Carmen's WhatsApp pulse answers: the client status
// label and the "🔴 דורש טיפול" block.
import type { PulseCriticalIssue } from "./critical-alerts.ts";

/** Keep the WhatsApp digest readable — remaining issues are counted, not listed. */
export const PULSE_CRITICAL_LINE_LIMIT = 5;

/** A client's pulse status as Carmen's WhatsApp answers show it. */
export const PULSE_STATUS_LABELS: Record<string, string> = {
  healthy: "🟢 תקין",
  warning: "🟡 תשומת לב",
  critical: "🔴 קריטי",
  no_data: "🟡 אין טבלת קמפיין מחוברת",
  inactive: "⚪ אין קמפיין פעיל",
};

/** The "🔴 דורש טיפול" block of a WhatsApp pulse answer, or [] without issues. */
export function criticalIssueLines(
  issues: Array<PulseCriticalIssue>,
): Array<string> {
  if (!issues.length) {
    return [];
  }
  // One line per client + alert type: four disapproved ads are one problem, not four.
  const groups = new Map<
    string,
    { client: string; label: string; campaigns: Array<string>; count: number }
  >();
  for (const issue of issues) {
    const client = issue.clientName || "לקוח לא מזוהה";
    const key = `${issue.clientId}:${issue.alertType}`;
    const group = groups.get(key) || {
      client,
      label: issue.label,
      campaigns: [],
      count: 0,
    };
    group.count += 1;
    if (issue.campaignName) {
      group.campaigns.push(issue.campaignName);
    }
    groups.set(key, group);
  }
  const grouped = [...groups.values()];
  const lines = ["", "🔴 דורש טיפול:"];
  for (const group of grouped.slice(0, PULSE_CRITICAL_LINE_LIMIT)) {
    const detail =
      group.count > 1
        ? ` ×${group.count}`
        : group.campaigns[0]
          ? ` — ${group.campaigns[0]}`
          : "";
    lines.push(`• ${group.client}: ${group.label}${detail}`);
  }
  const remaining = grouped.length - PULSE_CRITICAL_LINE_LIMIT;
  if (remaining > 0) {
    lines.push(`• ועוד ${remaining} התראות קריטיות בדשבורד`);
  }
  return lines;
}
