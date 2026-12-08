// The detailed pulse answer for one campaigner or client: per client the
// header of the pulse dashboard's client card, then its spending campaigns by
// goal (PulseClientRawCard), as WhatsApp text.
import {
  PULSE_DETAIL_GOAL_SECTIONS,
  formatPulseDetailDate,
  pulseDetailCampaignLine,
  type PulseDetailCampaign,
} from "./campaign-line.ts";
import { pulseRowHasNoRecentClientCall } from "../../_shared/pulse/client-call.ts";
import {
  PULSE_STATUS_LABELS,
  criticalIssueLines,
} from "../../_shared/pulse/digest-lines.ts";
import type { PulseCriticalIssue } from "../../_shared/campaign-pulse.ts";

/** One client's pulse snapshot, as get_latest_campaign_pulse loads it. */
export type PulseDetailClient = {
  client_id: string;
  client_name?: string | null;
  agency_name?: string | null;
  status?: string | null;
  calculated_at?: string | null;
  last_client_call_at?: string | null;
  no_recent_client_call?: boolean | null;
  last_meta_change_at?: string | null;
  campaign_breakdown?: unknown;
};

/** What the answer is about and where the dashboard is. */
export type PulseDetailScope = {
  /** The campaigner's or client's name for the title; null for none. */
  title: string | null;
  dashboardUrl: string;
  criticalIssues?: Array<PulseCriticalIssue>;
};

/** The whole answer: title, one block per client, critical issues, link. */
export function buildPulseDetailReport(
  rows: Array<PulseDetailClient>,
  { title, dashboardUrl, criticalIssues = [] }: PulseDetailScope,
): string {
  const clients = rows
    .slice()
    .sort((a, b) =>
      String(a.client_name || "").localeCompare(
        String(b.client_name || ""),
        "he",
      ),
    );
  const calculatedAt = clients
    .map((row) => row.calculated_at)
    .filter(Boolean)
    .sort()
    .at(-1);
  return [
    `*בדיקת דופק${title ? ` — ${title}` : ""}* (${clients.length} לקוחות)`,
    `חושבה: ${formatCalculatedAt(calculatedAt)}`,
    ...clients.flatMap((row) => ["", ...clientBlock(row)]),
    ...criticalIssueLines(criticalIssues),
    "",
    "פירוט מלא בדשבורד בדיקת דופק:",
    dashboardUrl,
  ].join("\n");
}

function clientBlock(row: PulseDetailClient): Array<string> {
  const campaigns = spendingCampaigns(row.campaign_breakdown);
  const lastTouch =
    campaigns
      .map((campaign) => campaign.last_change_at)
      .filter(Boolean)
      .sort()
      .at(-1) ??
    row.last_meta_change_at ??
    null;
  const call = row.last_client_call_at
    ? formatPulseDetailDate(row.last_client_call_at)
    : "—";
  const callWarning = pulseRowHasNoRecentClientCall(row) ? " 📞" : "";
  const status =
    PULSE_STATUS_LABELS[String(row.status || "")] || String(row.status || "—");
  const lines = [
    `*${row.client_name || "לקוח ללא שם"}* (סוכנות: ${row.agency_name || "—"})`,
    `${status} · שיחת לקוח: ${call}${callWarning} · נגיעה בקמפיין: ${formatPulseDetailDate(lastTouch)}`,
  ];
  if (!campaigns.length) {
    lines.push("אין קמפיינים עם הוצאה ב-7 הימים האחרונים");
    return lines;
  }
  for (const [goal, label] of PULSE_DETAIL_GOAL_SECTIONS) {
    const inGoal = campaigns
      .filter((campaign) => (campaign.goal || "unknown") === goal)
      .sort((a, b) =>
        String(a.campaign_name || "").localeCompare(
          String(b.campaign_name || ""),
          "he",
        ),
      );
    if (inGoal.length) {
      lines.push(`${label}:`, ...inGoal.map(pulseDetailCampaignLine));
    }
  }
  return lines;
}

/** Campaigns that spent in the last 7 days, as the dashboard lists them. */
function spendingCampaigns(breakdown: unknown): Array<PulseDetailCampaign> {
  if (!Array.isArray(breakdown)) {
    return [];
  }
  return (breakdown as Array<PulseDetailCampaign>).filter(
    (campaign) => Number(campaign?.spend_7d || 0) > 0,
  );
}

function formatCalculatedAt(value: string | null | undefined): string {
  const time = value ? new Date(value).getTime() : Number.NaN;
  if (Number.isNaN(time)) {
    return "—";
  }
  return new Intl.DateTimeFormat("he-IL", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jerusalem",
  }).format(time);
}
