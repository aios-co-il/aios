import type { DashboardDb } from "../http.ts";

/** Last calendar month's call snapshots per category, and that month's bounds. */
export type MaskyooResult = {
  snapshots: Array<Record<string, unknown>>;
  period: { start: string; end: string } | null;
};

/**
 * The client's Maskyoo call snapshots for last month in the given tenants.
 * A failure is logged and keeps the period if it was already set.
 */
export async function loadMaskyoo(
  supabase: DashboardDb,
  tenants: Array<string>,
  clientId: string | null,
): Promise<MaskyooResult> {
  const result: MaskyooResult = { snapshots: [], period: null };
  if (!clientId) {
    return result;
  }
  try {
    const now = new Date();
    const prevMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0);
    const prevMonthStart = new Date(
      prevMonthEnd.getFullYear(),
      prevMonthEnd.getMonth(),
      1,
    );
    const period = {
      start: toIsoDate(prevMonthStart),
      end: toIsoDate(prevMonthEnd),
    };
    result.period = period;
    const { data: snaps } = await supabase
      .from("seo_call_snapshots")
      .select("category, incoming_count, is_manual")
      .in("tenant_id", tenants)
      .eq("client_id", clientId)
      .eq("period_start", period.start)
      .eq("period_end", period.end);
    result.snapshots = snaps || [];
  } catch (e) {
    console.error("Error fetching maskyoo snapshots:", e);
  }
  return result;
}

/** The UTC yyyy-MM-dd of a date. */
function toIsoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}
