import {
  isLegacyClientCallFlag,
  pulseRowHasNoRecentClientCall,
} from "./client-call.ts";
import type { PulseCampaignBreakdownRow } from "./goal-rows.ts";

export type PulseDigestClientRow = {
  status?: string | null;
  client_name?: string | null;
  agency_name?: string | null;
  flags?: unknown;
  campaign_breakdown?: Array<PulseCampaignBreakdownRow> | null;
  no_recent_client_call?: boolean | null;
};

export type ClientPerformance = {
  name: string;
  agency: string | null;
  status: "critical" | "warning" | "healthy" | "inactive" | null;
  reason: string | null;
  ops: boolean;
  /** Separate contact indicator: no client call logged in 14 days. */
  noRecentCall: boolean;
};

/** Flags about our data pipeline (report table, sync), not about campaign results. */
const OPERATIONAL_FLAG = /סנכרון|אין טבלת קמפיין/;

/**
 * Campaign-performance status of one client, with operational gaps set aside.
 * The client-call gap is reported separately and never paints an account yellow.
 */
export function clientPerformance(
  row: PulseDigestClientRow,
): ClientPerformance {
  const allFlags = (Array.isArray(row.flags) ? row.flags : []).map(String);
  // Snapshots written before AIO-227 still carry the call gap as a flag.
  const flags = allFlags.filter((flag) => !isLegacyClientCallFlag(flag));
  const perfFlags = flags.filter((flag) => !OPERATIONAL_FLAG.test(flag));
  const ops = row.status === "no_data" || flags.length > perfFlags.length;
  let status: ClientPerformance["status"] = null;
  if (row.status === "critical") {
    status = "critical";
  } else if (row.status === "warning") {
    // Only a warning explained entirely by operational (or legacy call) flags counts as healthy performance.
    status = perfFlags.length || !allFlags.length ? "warning" : "healthy";
  } else if (row.status === "healthy") {
    status = "healthy";
  } else if (row.status === "inactive") {
    // Every campaign is paused: its own bucket, never red or yellow.
    status = "inactive";
  }
  const criticalCampaign = (
    Array.isArray(row.campaign_breakdown) ? row.campaign_breakdown : []
  ).find((campaign) => campaign.status === "critical");
  const campaignReason = criticalCampaign
    ? `${criticalCampaign.campaign_name || "קמפיין"}: ${criticalCampaign.status_reason || "חריגה"}`
    : null;
  return {
    name: row.client_name || "לקוח",
    agency: row.agency_name || null,
    status,
    reason:
      status === "critical"
        ? campaignReason || perfFlags[0] || null
        : perfFlags[0] || null,
    ops,
    noRecentCall: pulseRowHasNoRecentClientCall(row),
  };
}

/** How many clients are in each performance bucket. */
export function tallyPerformance(clients: Array<ClientPerformance>) {
  return {
    critical: clients.filter((c) => c.status === "critical").length,
    warning: clients.filter((c) => c.status === "warning").length,
    healthy: clients.filter((c) => c.status === "healthy").length,
    inactive: clients.filter((c) => c.status === "inactive").length,
    ops: clients.filter((c) => c.ops).length,
    noCall: clients.filter((c) => c.noRecentCall).length,
  };
}

/** The digest lines naming critical and warning clients, five of each at most. */
export function performanceDetailLines(
  clients: Array<ClientPerformance>,
): Array<string> {
  const lines: Array<string> = [];
  const critical = clients.filter((c) => c.status === "critical");
  for (const c of critical.slice(0, 5)) {
    lines.push(`🔴 ${c.name}${c.reason ? ` — ${c.reason}` : ""}`);
  }
  if (critical.length > 5) {
    lines.push(`🔴 ועוד ${critical.length - 5}`);
  }
  const warning = clients
    .filter((c) => c.status === "warning")
    .map((c) => c.name);
  if (warning.length) {
    lines.push(
      `🟡 ${warning.slice(0, 6).join(", ")}${warning.length > 6 ? ` ועוד ${warning.length - 6}` : ""}`,
    );
  }
  return lines;
}

/** Surfaces that must never receive the full pulse Markdown table. */
export function pulseSurfacePrefersWhatsAppDigest(
  surface: string | null | undefined,
): boolean {
  return surface === "whatsapp" || surface === "task";
}
