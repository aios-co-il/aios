// One campaign of the detailed pulse answer: the columns of the pulse
// dashboard's client card (PulseClientRawCard), as one WhatsApp line.
import { campaignDeliveryStatusLabel } from "../../_shared/campaign-goal/delivery-status.ts";

/** The campaign_breakdown fields the detailed answer reads. */
export type PulseDetailCampaign = {
  campaign_name?: string | null;
  goal?: string | null;
  platform?: string | null;
  delivery_status?: string | null;
  status?: string | null;
  spend_7d?: number | null;
  outcomes_7d?: number | null;
  outcome_kind?: string | null;
  revenue_7d?: number | null;
  efficiency_7d?: number | null;
  data_fresh_through?: string | null;
  last_change_at?: string | null;
};

/** The dashboard's goal sections, in its order. */
export const PULSE_DETAIL_GOAL_SECTIONS: Array<[string, string]> = [
  ["leads", "לידים"],
  ["engagement", "אינגייג׳מנט"],
  ["ecommerce", "איקומרס"],
  ["unknown", "טעון סיווג"],
];

const STATUS_MARKS: Record<string, string> = {
  healthy: "🟢",
  warning: "🟡",
  critical: "🔴",
  no_data: "⚪",
};

const ENGAGEMENT_OUTCOMES: Record<string, string> = {
  video_views: "צפיות",
  conversations: "שיחות",
  messages: "הודעות",
  engagements: "אינטראקציות",
  link_clicks: "קליקים",
  landing_page_views: "צפיות בדף",
};

/** The campaign's line, as the dashboard's campaign table shows it. */
export function pulseDetailCampaignLine(campaign: PulseDetailCampaign): string {
  const mark = STATUS_MARKS[String(campaign.status || "")] || "⚪";
  const platform = campaign.platform === "google" ? "Google Ads" : "Meta";
  const delivery = campaignDeliveryStatusLabel(
    String(campaign.delivery_status || "unknown"),
  );
  const metrics = [
    `הוצאה ${formatPulseDetailMoney(campaign.spend_7d)}`,
    `${outcomeLabel(campaign)} ${formatCount(campaign.outcomes_7d)}`,
    ...(campaign.goal === "ecommerce"
      ? [`הכנסה ${formatPulseDetailMoney(campaign.revenue_7d)}`]
      : []),
    `${efficiencyLabel(campaign.goal)} ${formatEfficiency(campaign)}`,
  ].join(" · ");
  const dates = `נתונים עד ${formatPulseDetailDate(campaign.data_fresh_through)} · שינוי אחרון ${formatPulseDetailDate(campaign.last_change_at)}`;
  return `• ${mark} ${campaign.campaign_name || "קמפיין ללא שם"} (${platform}, ${delivery}): ${metrics} | ${dates}`;
}

/** Whole shekels with thousands separators, or "—". */
export function formatPulseDetailMoney(value: number | null | undefined) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return "—";
  }
  return `₪${new Intl.NumberFormat("he-IL").format(Math.round(Number(value)))}`;
}

/** dd.MM in Israel time, or "—". */
export function formatPulseDetailDate(value: string | null | undefined) {
  const time = value ? new Date(value).getTime() : Number.NaN;
  if (Number.isNaN(time)) {
    return "—";
  }
  return new Intl.DateTimeFormat("he-IL", {
    day: "2-digit",
    month: "2-digit",
    timeZone: "Asia/Jerusalem",
  }).format(time);
}

function outcomeLabel({ goal, outcome_kind }: PulseDetailCampaign): string {
  if (goal === "leads") {
    return "לידים";
  }
  if (goal === "ecommerce") {
    return "רכישות";
  }
  if (goal === "engagement") {
    return ENGAGEMENT_OUTCOMES[String(outcome_kind || "")] || "תוצאות";
  }
  return "תוצאות";
}

function efficiencyLabel(goal: string | null | undefined): string {
  if (goal === "ecommerce") {
    return "ROAS";
  }
  return goal === "leads" ? "עלות לליד" : "עלות לתוצאה";
}

function formatEfficiency(campaign: PulseDetailCampaign): string {
  const value = campaign.efficiency_7d;
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return "—";
  }
  if (campaign.goal === "ecommerce") {
    return Number(value).toFixed(2);
  }
  return formatPulseDetailMoney(value);
}

function formatCount(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return "—";
  }
  return new Intl.NumberFormat("he-IL").format(Math.round(Number(value)));
}
