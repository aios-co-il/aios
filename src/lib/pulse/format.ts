import type { CampaignGoal } from "./types";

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
