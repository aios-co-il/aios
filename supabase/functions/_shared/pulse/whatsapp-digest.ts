import {
  NO_RECENT_CLIENT_CALL_TEXT,
  pulseRowHasNoRecentClientCall,
} from "./client-call.ts";
import { PULSE_STATUS_LABELS, criticalIssueLines } from "./digest-lines.ts";
import { buildPulseCategoryDigestLines } from "./category-digest.ts";
import {
  type ClientPerformance,
  type PulseDigestClientRow,
  clientPerformance,
  performanceDetailLines,
  tallyPerformance,
} from "./client-performance.ts";
import type { PulseCriticalIssue } from "./critical-alerts.ts";
import {
  type PulseCampaignBreakdownRow,
  type SnapshotExpandable,
  expandSnapshotsToGoalRows,
  goalLabel,
} from "./goal-rows.ts";

/**
 * Short WhatsApp pulse message: status counts + dashboard link only.
 * Policy: never paste per-client Markdown tables on WhatsApp.
 */
export function buildPulseWhatsAppDigest(
  rows: Array<{
    status?: string | null;
    client_name?: string | null;
    agency_name?: string | null;
    flags?: unknown;
    no_recent_client_call?: boolean | null;
    campaign_goal_mode?: string | null;
    is_ecommerce?: boolean | null;
    lead_goal_status?: string | null;
    ecommerce_goal_status?: string | null;
    leads_7d?: number | null;
    purchases_7d?: number | null;
    cpl_7d?: number | null;
    roas_7d?: number | null;
    cpl_change_pct?: number | null;
    roas_change_pct?: number | null;
    lead_spend_7d?: number | null;
    ecommerce_spend_7d?: number | null;
    spend_7d?: number | null;
    campaign_breakdown?: Array<PulseCampaignBreakdownRow> | null;
  }>,
  dashboardUrl: string,
  criticalIssues: Array<PulseCriticalIssue> = [],
): string {
  const goalRows = expandSnapshotsToGoalRows(rows as Array<SnapshotExpandable>);
  const categoryLines = buildPulseCategoryDigestLines(rows);
  const issueLines = criticalIssueLines(criticalIssues);
  if (goalRows.length === 1) {
    const row = goalRows[0];
    const label =
      PULSE_STATUS_LABELS[String(row.status || "")] ||
      String(row.status || "—");
    const name = row.client_name ? ` — ${row.client_name}` : "";
    const goalSuffix =
      row.campaign_goal_mode === "hybrid" ? ` (${goalLabel(row.goal)})` : "";
    const metricLine =
      row.efficiency_kind === "roas"
        ? `רכישות: ${row.outcomes_7d} · ROAS: ${row.efficiency ?? "—"}${row.change_pct !== null && row.change_pct !== undefined ? ` · שינוי ${row.change_pct > 0 ? "+" : ""}${row.change_pct}%` : ""}`
        : `לידים: ${row.outcomes_7d} · CPL: ₪${row.efficiency ?? "—"}${row.change_pct !== null && row.change_pct !== undefined ? ` · שינוי ${row.change_pct > 0 ? "+" : ""}${row.change_pct}%` : ""}`;
    const callLine = pulseRowHasNoRecentClientCall(rows[0])
      ? [`📞 ${NO_RECENT_CLIENT_CALL_TEXT}`]
      : [];
    return [
      `🩺 *בדיקת דופק${name}${goalSuffix}*`,
      `סטטוס: ${label}`,
      metricLine,
      ...callLine,
      ...(categoryLines.length ? ["", ...categoryLines] : []),
      ...issueLines,
      "",
      "🔗 *פירוט מלא בדשבורד בדיקת דופק*",
      dashboardUrl,
    ].join("\n");
  }
  const clients = rows.map((row) =>
    clientPerformance(row as PulseDigestClientRow),
  );
  const tally = tallyPerformance(clients);
  const agencies = new Map<string, Array<ClientPerformance>>();
  for (const client of clients) {
    if (!client.agency) {
      continue;
    }
    agencies.set(client.agency, [
      ...(agencies.get(client.agency) || []),
      client,
    ]);
  }
  const agencyLines: Array<string> = [];
  for (const [agency, members] of [...agencies.entries()].sort(
    (a, b) => b[1].length - a[1].length,
  )) {
    const t = tallyPerformance(members);
    agencyLines.push(
      "",
      `*${agency}* (${members.length}) — 🔴 ${t.critical} · 🟡 ${t.warning} · 🟢 ${t.healthy}${t.inactive ? ` · ⚪ ${t.inactive}` : ""}`,
    );
    agencyLines.push(...performanceDetailLines(members));
  }
  if (!agencies.size) {
    agencyLines.push(
      ...(performanceDetailLines(clients).length
        ? ["", ...performanceDetailLines(clients)]
        : []),
    );
  }
  return [
    "🩺 *בדיקת דופק הושלמה*",
    `נבדקו ${clients.length} לקוחות פעילים`,
    "",
    `🔴 *${tally.critical}* דורשים טיפול`,
    `🟡 *${tally.warning}* במגמה שלילית`,
    `🟢 *${tally.healthy}* תקינים`,
    ...(tally.inactive ? [`⚪ *${tally.inactive}* בלי קמפיין פעיל`] : []),
    ...(tally.ops
      ? [
          `⚙️ *${tally.ops}* עם בעיית תפעול (בלי טבלה מחוברת / סנכרון ישן) — בדשבורד`,
        ]
      : []),
    // Contact gap is its own count, never part of the status counts above.
    ...(tally.noCall
      ? ["", `📞 *${tally.noCall}* ${NO_RECENT_CLIENT_CALL_TEXT}`]
      : []),
    ...agencyLines,
    ...issueLines,
    "",
    "🔗 *צפה בדשבורד בדיקת דופק*",
    dashboardUrl,
  ].join("\n");
}
