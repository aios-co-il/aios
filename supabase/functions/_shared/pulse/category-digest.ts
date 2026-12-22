import type { PulseCampaignBreakdownRow } from "./goal-rows.ts";

export type PulseStatusCounts = {
  total: number;
  healthy: number;
  warning: number;
  critical: number;
  no_data: number;
  /** Every campaign paused: its own bucket, not part of attention. */
  inactive: number;
  /** warning + no_data — matches morning WA digest "לתשומת לב" bucket. */
  attention: number;
};

const OFF_DELIVERY = new Set(["paused", "removed", "ended"]);

export const PULSE_CATEGORY_LABELS: Array<[string, string]> = [
  ["leads", "לידים"],
  ["engagement", "אינגייג׳מנט"],
  ["ecommerce", "איקומרס"],
];

/**
 * Per-category counts for the WhatsApp digest, from the campaign-level
 * breakdown. Returns [] for legacy snapshots that have no breakdown, so the
 * digest falls back to the client-level summary.
 */
export function buildPulseCategoryDigestLines(
  rows: Array<{
    campaign_breakdown?: Array<PulseCampaignBreakdownRow> | null;
    client_name?: string | null;
  }>,
): Array<string> {
  const campaigns = rows.flatMap((row) =>
    (Array.isArray(row.campaign_breakdown) ? row.campaign_breakdown : []).map(
      (campaign) => ({
        ...campaign,
        client_name: campaign.client_name ?? row.client_name ?? null,
      }),
    ),
  );
  if (!campaigns.length) {
    return [];
  }

  const lines: Array<string> = ["📊 *לפי קטגוריה*"];
  for (const [goal, label] of PULSE_CATEGORY_LABELS) {
    const inGoal = campaigns.filter((campaign) => campaign.goal === goal);
    if (!inGoal.length) {
      continue;
    }
    const critical = inGoal.filter(
      (campaign) => campaign.status === "critical",
    ).length;
    const attention = inGoal.filter(
      (campaign) =>
        campaign.status === "warning" || campaign.status === "no_data",
    ).length;
    // A paused campaign is stored as healthy; count it as off, not as 🟢.
    const off = inGoal.filter(
      (campaign) =>
        campaign.status === "healthy" &&
        OFF_DELIVERY.has(campaign.delivery_status ?? ""),
    ).length;
    const healthy =
      inGoal.filter((campaign) => campaign.status === "healthy").length - off;
    const countLabel =
      inGoal.length === 1 ? "קמפיין אחד" : `${inGoal.length} קמפיינים`;
    const offPart = off > 0 ? ` · ⚪ ${off}` : "";
    lines.push(
      `${label}: 🔴 ${critical} · 🟡 ${attention} · 🟢 ${healthy}${offPart} (${countLabel})`,
    );
  }

  const unclassified = campaigns.filter(
    (campaign) => campaign.goal === "unknown",
  ).length;
  if (unclassified > 0) {
    lines.push(`טעונים סיווג: ${unclassified} — לא נכללים בקטגוריות`);
  }

  const exceptions = campaigns.filter(
    (campaign) => campaign.alert_eligible === true,
  );
  if (exceptions.length) {
    lines.push("", "🚨 *חריגות מאומתות*");
    for (const campaign of exceptions.slice(0, 3)) {
      const client = campaign.client_name ? `${campaign.client_name} — ` : "";
      lines.push(
        `🔴 ${client}${campaign.campaign_name || "קמפיין"}: ${campaign.status_reason || "חריגה מתמשכת"}`,
      );
    }
    if (exceptions.length > 3) {
      lines.push(`ועוד ${exceptions.length - 3}`);
    }
  }

  return lines;
}

/** Keep only pulse rows for clients assigned to the given campaigner (client_team). */
export function filterPulseRowsByClientIds<T extends { client_id: string }>(
  rows: Array<T>,
  clientIds: Iterable<string>,
): Array<T> {
  const allowed = new Set(clientIds);
  if (!allowed.size) {
    return [];
  }
  return rows.filter((row) => allowed.has(row.client_id));
}

/** Pulse rows per status, with warning and no_data also counted as attention. */
export function countPulseStatuses(
  rows: Array<{ status?: string | null }>,
): PulseStatusCounts {
  /** Rows with this status. */
  function count(status: string): number {
    return rows.filter((row) => row.status === status).length;
  }
  const warning = count("warning");
  const no_data = count("no_data");
  return {
    total: rows.length,
    healthy: count("healthy"),
    warning,
    critical: count("critical"),
    no_data,
    inactive: count("inactive"),
    attention: warning + no_data,
  };
}
