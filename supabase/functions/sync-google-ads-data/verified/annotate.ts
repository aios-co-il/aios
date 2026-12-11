import type { GoogleAdsRecord } from "../record.ts";
import { matchTokens, type SubmissionIndex } from "./submission-index.ts";

/** The WordPress site and its manual mappings (form or slug -> campaign id). */
export type VerifiedSite = {
  site_url: string;
  campaign_form_mapping?: Record<string, string> | null;
  campaign_url_mapping?: Record<string, string> | null;
};

/**
 * Sets verified_leads (and verified_source) on each campaign-level record on
 * or after `coveredFrom`, by priority: 1) manual form mapping, 2) exact
 * gad_campaignid, 3) legacy slug mapping, 4) campaign name ↔ slug overlap.
 */
export function annotateVerifiedLeads(
  records: Array<GoogleAdsRecord>,
  index: SubmissionIndex,
  site: VerifiedSite,
  coveredFrom: string,
): void {
  const formMapping = site.campaign_form_mapping || {};
  const manualMapping = site.campaign_url_mapping || {};
  const campaignIdToForms = invertMapping(formMapping);
  const campaignIdToSlugs = invertMapping(manualMapping);
  const slugEntries = Array.from(index.bySlug.keys()).map((s) => ({
    slug: s,
    tokens: matchTokens(s),
  }));

  for (const rec of records) {
    if ((rec.entity_level || "campaign") !== "campaign") {
      continue;
    }
    // Days older than the fetched submissions stay unannotated, not 0.
    if (rec.date < coveredFrom) {
      continue;
    }
    const mappedForms = campaignIdToForms.get(rec.campaign_id) || [];
    if (mappedForms.length > 0) {
      rec.verified_leads = sumOnDay(index.byFormId, mappedForms, rec.date);
      const formNames = mappedForms.map(
        (fid) => index.formTotals.get(fid)?.name || fid,
      );
      rec.verified_source = `${site.site_url} (טופס: ${formNames.join(", ")})`;
      continue;
    }

    const exactCount =
      index.byCampaignId.get(rec.campaign_id)?.get(rec.date) || 0;
    if (exactCount > 0) {
      rec.verified_leads = exactCount;
      rec.verified_source = site.site_url;
      continue;
    }

    const mappedSlugs = campaignIdToSlugs.get(rec.campaign_id) || [];
    if (mappedSlugs.length > 0) {
      rec.verified_leads = sumOnDay(index.bySlug, mappedSlugs, rec.date);
      rec.verified_source = `${site.site_url} (slug: ${mappedSlugs.join(", ")})`;
      continue;
    }

    annotateFuzzy(rec, index, site, slugEntries, exactCount);
  }
  console.log(
    `[sync-google-ads] enrichment: ${index.byCampaignId.size} cids, ${index.byFormId.size} forms, ${index.bySlug.size} slugs, ${Object.keys(formMapping).length} form mappings, ${Object.keys(manualMapping).length} slug mappings`,
  );
}

/** campaign id -> the keys (forms or slugs) mapped to it, skipping empty targets. */
function invertMapping(
  mapping: Record<string, string>,
): Map<string, Array<string>> {
  const byCampaign = new Map<string, Array<string>>();
  for (const [key, cid] of Object.entries(mapping)) {
    if (!cid) {
      continue;
    }
    const keys = byCampaign.get(cid) ?? [];
    keys.push(key);
    byCampaign.set(cid, keys);
  }
  return byCampaign;
}

/** The submissions of these keys on `day`. */
function sumOnDay(
  counts: Map<string, Map<string, number>>,
  keys: Array<string>,
  day: string,
): number {
  let total = 0;
  for (const key of keys) {
    const dm = counts.get(key);
    if (dm) {
      total += dm.get(day) || 0;
    }
  }
  return total;
}

/** Strategy 4: the slug sharing the most words with the campaign name. */
function annotateFuzzy(
  rec: GoogleAdsRecord,
  index: SubmissionIndex,
  site: VerifiedSite,
  slugEntries: Array<{ slug: string; tokens: Array<string> }>,
  exactCount: number,
): void {
  const cnTokens = matchTokens(rec.campaign_name);
  if (cnTokens.length === 0) {
    rec.verified_leads = exactCount;
    return;
  }
  let bestSlug: string | null = null;
  let bestOverlap = 0;
  for (const { slug, tokens } of slugEntries) {
    const overlap = tokens.filter((t) => cnTokens.includes(t)).length;
    if (overlap > bestOverlap) {
      bestOverlap = overlap;
      bestSlug = slug;
    }
  }
  if (bestSlug && bestOverlap >= 1) {
    const fuzzyCount = index.bySlug.get(bestSlug)?.get(rec.date) || 0;
    rec.verified_leads = fuzzyCount;
    if (fuzzyCount > 0) {
      rec.verified_source = `${site.site_url}/${bestSlug} (fuzzy)`;
    }
  } else {
    rec.verified_leads = 0;
  }
}
