import type {
  CampaignGoal,
  PulseGoalDisplayRow,
  PulseSnapshotRow,
} from "./types";

export function formatPulseMoney(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return "—";
  }
  return `₪${Math.round(Number(value) * 100) / 100}`;
}

export function goalLabel(goal: CampaignGoal): string {
  if (goal === "ecommerce") {
    return "איקומרס";
  }
  if (goal === "engagement") {
    return "אינגייג׳מנט";
  }
  return "לידים";
}

export function formatGoalOutcomes(
  row: Pick<PulseGoalDisplayRow, "goal" | "outcomes_7d">,
): string {
  return String(row.outcomes_7d);
}

export function formatGoalEfficiency(
  row: Pick<PulseGoalDisplayRow, "efficiency_kind" | "efficiency">,
): string {
  if (row.efficiency === null || row.efficiency === undefined) {
    return "—";
  }
  return row.efficiency_kind === "roas"
    ? `ROAS ${row.efficiency}`
    : `₪${row.efficiency}`;
}

export function formatGoalChange(
  row: Pick<PulseGoalDisplayRow, "change_pct">,
): string {
  return formatPulseChange(row.change_pct);
}

export function formatPulseOutcomes(
  row: Pick<PulseSnapshotRow, "is_ecommerce" | "leads_7d" | "purchases_7d">,
): string {
  if (row.is_ecommerce) {
    return row.purchases_7d === null || row.purchases_7d === undefined
      ? "—"
      : String(row.purchases_7d);
  }
  return row.leads_7d === null || row.leads_7d === undefined
    ? "—"
    : String(row.leads_7d);
}

export function formatPulseEfficiency(
  row: Pick<PulseSnapshotRow, "is_ecommerce" | "cpl_7d" | "roas_7d">,
): string {
  if (row.is_ecommerce) {
    return row.roas_7d === null || row.roas_7d === undefined
      ? "—"
      : `ROAS ${row.roas_7d}`;
  }
  return row.cpl_7d === null || row.cpl_7d === undefined
    ? "—"
    : `₪${row.cpl_7d}`;
}

export function formatPulseChange(
  cplChangePct: number | null | undefined,
): string {
  if (cplChangePct === null || cplChangePct === undefined) {
    return "—";
  }
  const sign = cplChangePct > 0 ? "+" : "";
  return `${sign}${cplChangePct}%`;
}

/** Build shareable authenticated pulse dashboard URL for a tenant + optional agency. */
export function buildPulseDashboardUrl(
  origin: string,
  tenantSlug: string,
  agencyId?: string | null,
): string {
  // App routes live under `/t/:tenantSlug/...` — without `/t/` TenantUnknownRoute
  // redirects unknown paths to home.
  const base = `${origin.replace(/\/$/, "")}/t/${tenantSlug}/dmm-dashboard`;
  if (agencyId && agencyId !== "all") {
    return `${base}?agency=${encodeURIComponent(agencyId)}`;
  }
  return base;
}
