import type { ShareDb } from "../http.ts";

/** One month of SEO work as the share shows it. */
type SeoMonth = {
  month: string;
  status: string;
  work: unknown;
  notes: string | null;
  share_token: string | null;
  snapshot: unknown | null;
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

/** The client's monthly SEO work and the share token of the month to open. */
export type SeoMonthly = {
  client_name: string | null;
  domain: string | null;
  share_token: string | null;
  months: Array<SeoMonth>;
};

/** The empty monthly block a GSC-only request returns. */
export const EMPTY_SEO_MONTHLY: SeoMonthly = {
  client_name: null,
  domain: null,
  share_token: null,
  months: [],
};

/**
 * The client's last twelve monthly SEO updates, each with its active share,
 * and the token of last month's share (else the newest shared month).
 */
export async function loadSeoMonthly(
  supabase: ShareDb,
  targetClientId: string | null,
  clientName: string | null,
  domain: string | null,
): Promise<SeoMonthly> {
  const seoMonthly: SeoMonthly = {
    client_name: clientName,
    domain,
    share_token: null,
    months: [],
  };
  if (!targetClientId) {
    return seoMonthly;
  }
  try {
    const [{ data: monthlyRows }, { data: monthlyShare }] = await Promise.all([
      supabase
        .from("seo_monthly_updates")
        .select("month, status, work, notes")
        .eq("client_id", targetClientId)
        .order("month", { ascending: false })
        .limit(12),
      supabase
        .from("seo_monthly_shares")
        .select("share_token, month, is_active, snapshot")
        .eq("client_id", targetClientId)
        .eq("is_active", true)
        .order("month", { ascending: false })
        .limit(12),
    ]);
    seoMonthly.months = toSeoMonths(monthlyRows || [], monthlyShare || []);
    seoMonthly.share_token = pickShareToken(seoMonthly.months);
  } catch (e) {
    console.error("Error fetching seo monthly work for public table:", e);
  }
  return seoMonthly;
}

/** Pairs each monthly update with its month's active share. */
function toSeoMonths(
  monthlyRows: Array<MonthlyRow>,
  monthlyShare: Array<MonthlyShareRow>,
): Array<SeoMonth> {
  const shareByMonth = new Map<string, MonthlyShareRow>();
  for (const shareRow of monthlyShare) {
    shareByMonth.set(String(shareRow.month || "").slice(0, 10), shareRow);
  }
  return monthlyRows.map((row) => {
    const month = String(row.month || "").slice(0, 10);
    const shareRow = shareByMonth.get(month);
    return {
      month,
      status: row.status || "stable",
      work: row.work ?? {},
      notes: row.notes ?? null,
      share_token: shareRow?.share_token || null,
      snapshot:
        shareRow?.snapshot && typeof shareRow.snapshot === "object"
          ? shareRow.snapshot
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
