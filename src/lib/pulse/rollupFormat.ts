import type { PulseCampaignGoalRow } from "@/lib/pulseCampaignGoals";
import type { PulseCampaignAlertAck, PulseClientGoalRollup } from "./types";

export function formatCampaignTouchSummary(
  rollup: Pick<
    PulseClientGoalRollup,
    | "last_campaign_change_at"
    | "last_meta_change_at"
    | "meta_change_availability"
  >,
): string {
  const at = rollup.last_campaign_change_at || rollup.last_meta_change_at;
  if (!at) {
    if (rollup.meta_change_availability === "no_campaign_change_in_30d") {
      return "לא נמצא";
    }
    return "לא זמין";
  }
  return new Date(at).toLocaleDateString("he-IL", {
    timeZone: "Asia/Jerusalem",
    day: "numeric",
    month: "numeric",
    year: "numeric",
  });
}

export function formatCampaignTouchDetails(
  rollup: PulseClientGoalRollup,
): string {
  const at = rollup.last_campaign_change_at || rollup.last_meta_change_at;
  if (!at) {
    if (rollup.meta_change_availability === "no_campaign_change_in_30d") {
      return "לא נמצא שינוי בקמפיין ב-30 הימים האחרונים";
    }
    return "לא זמין";
  }
  const when = new Date(at).toLocaleString("he-IL", {
    timeZone: "Asia/Jerusalem",
    dateStyle: "short",
    timeStyle: "short",
  });
  const lines = [`תאריך: ${when}`];
  if (rollup.last_meta_change_type) {
    lines.push(`סוג: ${rollup.last_meta_change_type}`);
  }
  if (rollup.last_meta_change_object) {
    lines.push(`אובייקט: ${rollup.last_meta_change_object}`);
  }
  if (rollup.last_meta_change_actor) {
    lines.push(`מי ביצע: ${rollup.last_meta_change_actor}`);
  }
  if (rollup.campaigns.length > 1) {
    lines.push(
      `קמפיינים בקבוצה: ${rollup.campaigns.map((row) => row.campaign_name).join(", ")}`,
    );
  }
  return lines.join("\n");
}

export function formatRollupEfficiency(
  row: Pick<PulseClientGoalRollup, "efficiency_kind" | "efficiency">,
): string {
  if (row.efficiency === null || row.efficiency === undefined) {
    return "—";
  }
  if (row.efficiency_kind === "roas") {
    return `ROAS ${row.efficiency}`;
  }
  return `₪${row.efficiency}`;
}

export function formatRollupOutcomes(
  row: Pick<PulseClientGoalRollup, "goal" | "outcomes_7d">,
): string {
  if (row.outcomes_7d === null) {
    return "—";
  }
  return String(row.outcomes_7d);
}

export function resolveCampaignOperatorTouch(
  campaign: Pick<
    PulseCampaignGoalRow,
    "campaign_id" | "campaign_name" | "last_change_at" | "delivery_status"
  >,
  alerts: Array<PulseCampaignAlertAck>,
): { at: string | null; label: string } {
  const matches = alerts.filter(
    (alert) =>
      alert.campaign_id &&
      campaign.campaign_id &&
      alert.campaign_id === campaign.campaign_id,
  );
  const latestAck = matches
    .filter((alert) => alert.acknowledged_at)
    .sort((a, b) =>
      String(b.acknowledged_at).localeCompare(String(a.acknowledged_at)),
    )[0];
  if (latestAck?.acknowledged_at) {
    return { at: latestAck.acknowledged_at, label: "אושרה התראה" };
  }
  if (campaign.delivery_status === "paused" && campaign.last_change_at) {
    return { at: campaign.last_change_at, label: "הושהה בפלטפורמה" };
  }
  if (campaign.last_change_at) {
    return { at: campaign.last_change_at, label: "שינוי אחרון" };
  }
  return { at: null, label: "לא תועד" };
}

export function formatOperatorTouch(at: string | null): string {
  if (!at) {
    return "לא תועד";
  }
  return new Date(at).toLocaleString("he-IL", {
    timeZone: "Asia/Jerusalem",
    dateStyle: "short",
    timeStyle: "short",
  });
}
