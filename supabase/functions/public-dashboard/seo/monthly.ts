import type { DashboardDb } from "../http.ts";

/** One month of SEO work as the share shows it. */
export type SeoMonth = {
  month: string;
  status: string;
  work: unknown;
  notes: string | null;
  share_token: string | null;
  snapshot: unknown | null;
};

/** The months and the share token of the month to open; empty on failure. */
export type SeoMonthlyWork = {
  months: Array<SeoMonth>;
  share_token: string | null;
};

/** A seo_monthly_updates row. */
type MonthlyRow = {
  month?: string | null;
  status?: string | null;
  work?: unknown;
  notes?: string | null;
};

/** A seo_monthly_shares row. */
type MonthlyShareRow = {
  share_token?: string | null;
  month?: string | null;
  snapshot?: unknown;
};

/**
 * The client's last twelve monthly SEO updates, each with its active share,
 * and the token of last month's share (else the newest shared month).
 */
export async function loadSeoMonthlyWork(
  supabase: DashboardDb,
  clientId: string | null,
): Promise<SeoMonthlyWork> {
  const work: SeoMonthlyWork = { months: [], share_token: null };
  if (!clientId) {
    return work;
  }
  try {
    const [{ data: monthlyRows }, { data: monthlyShare }] = await Promise.all([
      supabase
        .from("seo_monthly_updates")
        .select("month, status, work, notes")
        .eq("client_id", clientId)
        .order("month", { ascending: false })
        .limit(12),
      supabase
        .from("seo_monthly_shares")
        .select("share_token, month, is_active, snapshot")
        .eq("client_id", clientId)
        .eq("is_active", true)
        .order("month", { ascending: false })
        .limit(12),
    ]);
    const months = toSeoMonths(monthlyRows || [], monthlyShare || []);
    return { months, share_token: pickShareToken(months) };
  } catch (e) {
    console.error("Error fetching seo monthly work for public dashboard:", e);
    return work;
  }
}

/** Pairs each monthly update with its month's active share. */
function toSeoMonths(
  monthlyRows: Array<MonthlyRow>,
  monthlyShare: Array<MonthlyShareRow>,
): Array<SeoMonth> {
  const shareByMonth = new Map<string, MonthlyShareRow>();
  for (const share of monthlyShare) {
    shareByMonth.set(String(share.month || "").slice(0, 10), share);
  }
  return monthlyRows.map((row) => {
    const month = String(row.month || "").slice(0, 10);
    const share = shareByMonth.get(month);
    return {
      month,
      status: row.status || "stable",
      work: row.work ?? {},
      notes: row.notes ?? null,
      share_token: share?.share_token || null,
      snapshot:
        share?.snapshot && typeof share.snapshot === "object"
          ? share.snapshot
          : null,
    };
  });
}

/** Last month's share token, else the newest month that has one. */
function pickShareToken(months: Array<SeoMonth>): string | null {
  const now = new Date();
  const lastMonthDate = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1),
  );
  const lastMonth = `${lastMonthDate.getUTCFullYear()}-${String(lastMonthDate.getUTCMonth() + 1).padStart(2, "0")}-01`;
  const matched =
    months.find((m) => m.month === lastMonth && m.share_token) ||
    months.find((m) => m.share_token) ||
    null;
  return matched?.share_token || null;
}
