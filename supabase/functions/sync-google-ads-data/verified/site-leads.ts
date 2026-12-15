import { jerusalemToday } from "../../_shared/report-sync-window.ts";
import type { SyncDb } from "../context.ts";
import {
  coveredFromFetched,
  elementorLookback,
} from "../elementor-lookback.ts";
import type { GoogleAdsRecord } from "../record.ts";
import { annotateVerifiedLeads, type VerifiedSite } from "./annotate.ts";
import { indexSubmissions } from "./submission-index.ts";

/** The site leads were verified against, and the oldest day annotated (older records keep stored counts). */
export type VerifiedLeads = {
  verifiedSiteUrl: string | null;
  verifiedFrom: string | null;
};

/**
 * Checks lead counts against the client's connected WordPress site: counts
 * Elementor submissions per campaign and day, which catches gaps between
 * Google's "Conversions" and real form submissions. Non-fatal: any failure
 * leaves the raw Google data.
 */
export async function verifySiteLeads(
  admin: SyncDb,
  clientId: string | null,
  records: Array<GoogleAdsRecord>,
  startIso: string,
): Promise<VerifiedLeads> {
  const verified: VerifiedLeads = { verifiedSiteUrl: null, verifiedFrom: null };
  try {
    if (!clientId) {
      return verified;
    }
    const { data: wpSites } = await admin
      .from("social_media_wordpress_sites")
      .select("id, site_url, campaign_url_mapping, campaign_form_mapping")
      .eq("client_id", clientId)
      .eq("is_active", true)
      .limit(1);
    const site: (VerifiedSite & { id: string }) | undefined = wpSites?.[0];
    if (!site) {
      console.log(
        "[sync-google-ads] no active WP site for client; skipping verification",
      );
      return verified;
    }
    verified.verifiedSiteUrl = site.site_url;
    // The submission fetch counts back from now, so a past window asks
    // for the days from its start through today.
    const lookback = elementorLookback(startIso, jerusalemToday());
    const { data: subData, error: subErr } = await admin.functions.invoke(
      "fetch-elementor-submissions",
      { body: { site_id: site.id, days: lookback.days } },
    );
    if (subErr || !subData?.success || !Array.isArray(subData.submissions)) {
      console.warn(
        "[sync-google-ads] WP enrichment skipped:",
        subErr?.message || subData?.error,
      );
      return verified;
    }
    const coveredFrom = coveredFromFetched(lookback.coveredFrom, subData);
    verified.verifiedFrom = coveredFrom;
    annotateVerifiedLeads(
      records,
      indexSubmissions(subData.submissions),
      site,
      coveredFrom,
    );
  } catch (enrichErr) {
    console.warn(
      "[sync-google-ads] enrichment error (non-fatal):",
      enrichErr instanceof Error ? enrichErr.message : undefined,
    );
  }
  return verified;
}
