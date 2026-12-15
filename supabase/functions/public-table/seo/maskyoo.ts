import type { ShareDb } from "../http.ts";

/** A category's incoming calls for the month. */
type CallSnapshot = {
  category: string;
  incoming_count: number;
  is_manual: boolean;
};

/** Last calendar month's call snapshots per category, and that month's bounds. */
export type MaskyooResult = {
  snapshots: Array<CallSnapshot>;
  period: { start: string; end: string } | null;
};

/** The client's Maskyoo call snapshots for last month; none on failure. */
export async function loadMaskyooSnapshots(
  supabase: ShareDb,
  tenants: Array<string>,
  targetClientId: string | null,
): Promise<MaskyooResult> {
  if (!targetClientId) {
    return { snapshots: [], period: null };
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
    const { data: snaps } = await supabase
      .from("seo_call_snapshots")
      .select("category, incoming_count, is_manual")
      .in("tenant_id", tenants)
      .eq("client_id", targetClientId)
      .eq("period_start", period.start)
      .eq("period_end", period.end);
    return { snapshots: snaps || [], period };
  } catch (e) {
    console.error("Error fetching maskyoo snapshots:", e);
    return { snapshots: [], period: null };
  }
}

/** The UTC yyyy-MM-dd of a date. */
function toIsoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}
