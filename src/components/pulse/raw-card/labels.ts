import { formatPulseMoney } from "@/lib/pulseDashboard";
import type {
  PulseCampaignGoal,
  PulseCampaignGoalRow,
} from "@/lib/pulseCampaignGoals";

/** Section heading of each campaign goal. */
export const GOAL_SECTION_LABELS: Record<PulseCampaignGoal, string> = {
  leads: "לידים",
  engagement: "אינגייג׳מנט",
  ecommerce: "איקומרס",
  unknown: "טעון סיווג",
};

/** The order the goal sections appear in. */
export const GOAL_SECTION_ORDER: Array<PulseCampaignGoal> = [
  "leads",
  "engagement",
  "ecommerce",
  "unknown",
];

/** A whole number in Hebrew format, or a dash. */
export function formatNumber(value: number | null | undefined): string {
  return value === null || value === undefined
    ? "—"
    : new Intl.NumberFormat("he-IL").format(Math.round(value));
}

/** A date (or date-time) in Israel time, or a dash. */
export function formatDate(value: string | null | undefined): string {
  return value
    ? new Date(
        value.length === 10 ? `${value}T12:00:00Z` : value,
      ).toLocaleString("he-IL", {
        timeZone: "Asia/Jerusalem",
        dateStyle: "short",
        ...(value.length === 10 ? {} : { timeStyle: "short" as const }),
      })
    : "—";
}

/** Header of the outcome column for the goal and outcome kind. */
export function outcomeColumnLabel(
  goal: PulseCampaignGoal,
  outcomeKind: string | null,
): string {
  if (goal === "leads") {
    return "לידים";
  }
  if (goal === "ecommerce") {
    return "רכישות";
  }
  if (goal === "engagement") {
    const labels: Record<string, string> = {
      video_views: "צפיות",
      conversations: "שיחות",
      messages: "הודעות",
      engagements: "אינטראקציות",
      link_clicks: "קליקים",
      landing_page_views: "צפיות בדף",
    };
    return outcomeKind ? labels[outcomeKind] || "תוצאות" : "תוצאות";
  }
  return "תוצאות";
}

/** Header of the efficiency column (ROAS, cost per lead or result). */
export function efficiencyColumnLabel(row: PulseCampaignGoalRow): string {
  if (row.goal === "ecommerce") {
    return "ROAS";
  }
  if (row.goal === "leads") {
    return "עלות לליד";
  }
  if (row.goal === "engagement") {
    return "עלות לתוצאה";
  }
  return "יעילות";
}

/** The row's 7-day efficiency: ROAS as a ratio, costs as money. */
export function formatEfficiency(row: PulseCampaignGoalRow): string {
  if (row.efficiency_7d === null || row.efficiency_7d === undefined) {
    return "—";
  }
  if (row.goal === "ecommerce") {
    return row.efficiency_7d.toFixed(2);
  }
  return formatPulseMoney(row.efficiency_7d);
}

/** Display name of the ad platform. */
export function platformLabel(
  platform: PulseCampaignGoalRow["platform"],
): string {
  return platform === "meta" ? "Meta" : "Google Ads";
}
