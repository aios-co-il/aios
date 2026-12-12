import type { DashboardDb } from "../http.ts";
import { resolveGscAccessToken } from "../../_shared/gscKeywords.ts";

/** A keyword's numbers in one comparison window. */
type GscKeyword = {
  keyword: string;
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
};

/** Keyword rows per comparison period (SEO ranking deltas). */
export type GscMultiPeriod = {
  prevMonth: Array<GscKeyword>;
  threeMonth: Array<GscKeyword>;
  yearly: Array<GscKeyword>;
};

/**
 * The site's keywords for a month ago, three months ago and a year ago, read
 * live from the GSC API. Null without a site, tenants or a token; a failure
 * is logged and returns null.
 */
export async function loadGscMultiPeriod(
  supabase: DashboardDb,
  siteUrl: string | null,
  tenants: Array<string>,
): Promise<GscMultiPeriod | null> {
  if (!siteUrl || tenants.length === 0) {
    return null;
  }
  try {
    const accessToken = await resolveGscAccessToken(supabase, tenants);
    if (!accessToken) {
      return null;
    }
    const [pm, tm, yr] = await Promise.all([
      fetchPeriod(accessToken, siteUrl, 58, 30),
      fetchPeriod(accessToken, siteUrl, 118, 90),
      fetchPeriod(accessToken, siteUrl, 393, 365),
    ]);
    return { prevMonth: pm, threeMonth: tm, yearly: yr };
  } catch (e) {
    console.error("Error fetching GSC multi-period (dashboard):", e);
    return null;
  }
}

/** Up to 1,000 final-data keywords between two day offsets; none on an API error. */
async function fetchPeriod(
  accessToken: string,
  siteUrl: string,
  startOffset: number,
  endOffset: number,
): Promise<Array<GscKeyword>> {
  const gscApiUrl = `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(siteUrl)}/searchAnalytics/query`;
  const resp = await fetch(gscApiUrl, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      startDate: dateMinus(startOffset),
      endDate: dateMinus(endOffset),
      dimensions: ["query"],
      rowLimit: 1000,
      dataState: "final",
    }),
  });
  if (!resp.ok) {
    console.error(
      "GSC multi-period error (dashboard)",
      resp.status,
      await resp.text(),
    );
    return [];
  }
  const json = await resp.json();
  const rows: Array<GscApiRow> = Array.isArray(json.rows) ? json.rows : [];
  return rows.map((row) => ({
    keyword: row.keys?.[0] || "",
    clicks: row.clicks || 0,
    impressions: row.impressions || 0,
    ctr: row.ctr ? Math.round(row.ctr * 10000) / 100 : 0,
    position: row.position ? Math.round(row.position * 10) / 10 : 0,
  }));
}

/** A searchAnalytics row. */
type GscApiRow = {
  keys?: Array<string>;
  clicks?: number;
  impressions?: number;
  ctr?: number;
  position?: number;
};

/** The UTC yyyy-MM-dd of `days` days ago. */
function dateMinus(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().split("T")[0];
}
