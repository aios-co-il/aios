import type { PulseSnapshotRow, PulseStatus } from "./types";

export function pulseStatusToOverall(
  status: PulseStatus | null | undefined,
): "green" | "yellow" | "red" {
  if (status === "critical") {
    return "red";
  }
  if (status === "warning" || status === "no_data") {
    return "yellow";
  }
  if (status === "healthy" || status === "inactive") {
    // inactive (every campaign paused) is never red or yellow.
    return "green";
  }
  return "yellow";
}

export function overallStatusLabel(status: "green" | "yellow" | "red"): string {
  if (status === "green") {
    return "🟢 תקין";
  }
  if (status === "red") {
    return "🔴 דורש טיפול";
  }
  return "🟡 לתשומת לב";
}

export function buildPulseAlgorithmMetrics(
  pulse: PulseSnapshotRow | null,
): Record<string, unknown> {
  if (!pulse) {
    return {};
  }
  return {
    status: pulse.status,
    spend_7d: pulse.spend_7d,
    leads_7d: pulse.leads_7d,
    purchases_7d: pulse.purchases_7d,
    cpl_7d: pulse.cpl_7d,
    cpl_change_pct: pulse.cpl_change_pct,
    roas_7d: pulse.roas_7d,
    data_fresh_through: pulse.data_fresh_through,
    calculated_at: pulse.calculated_at,
  };
}

export function pulseStatusLabel(
  status: PulseStatus | null | undefined,
): string {
  switch (status) {
    case "healthy":
      return "🟢 תקין";
    case "warning":
      return "🟡 תשומת לב";
    case "critical":
      return "🔴 קריטי";
    case "no_data":
      return "🟡 אין טבלת קמפיין מחוברת";
    case "inactive":
      return "⚪ אין קמפיין פעיל";
    default:
      return "🟡 ממתין לבדיקה";
  }
}
