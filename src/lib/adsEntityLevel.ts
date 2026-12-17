import type { AdsEntityLevel } from "./ads-entity/levels";
export {
  ADS_ENTITY_LEVELS,
  ADS_ENTITY_LEVEL_LABELS,
  ADS_ENTITY_SEARCH_PLACEHOLDERS,
  type AdsEntityLevel,
} from "./ads-entity/levels";
import {
  addFacebookCampaignTypeRow,
  aggregateFacebookCampaignsFromRecords,
  getAdsPurchasesFromData,
  getLeadsFromData,
  getRevenueFromData,
  getSpendFromData,
  type AdsMetricData,
  type FacebookCampaignRow,
  type RawAdsMetricData,
} from "@/lib/adsMetrics";
import { ADS_TABLE_TYPES } from "@functions/_shared/ads-sync/dashboard-rows.ts";
import {
  addFacebookFollowers,
  emptyFacebookFollowers,
  type FacebookFollowerTotals,
} from "@/lib/facebookFollowers";

export function resolveRecordEntityLevel(
  data: Record<string, unknown> | undefined | null,
): AdsEntityLevel {
  const level = String(data?.entity_level || "campaign").toLowerCase();
  if (level === "adset" || level === "ad") {
    return level;
  }
  return "campaign";
}

const ADS_INTEGRATION_TYPES: ReadonlySet<string> = new Set(ADS_TABLE_TYPES);

export function isAdsIntegrationType(
  integrationType: string | null | undefined,
): boolean {
  return !!integrationType && ADS_INTEGRATION_TYPES.has(integrationType);
}

/**
 * Dashboards and pulse metrics must aggregate campaign-level rows only — adset/ad rows duplicate spend.
 * Dashboard reads apply the same rule in their queries (DASHBOARD_CAMPAIGN_ROWS_FILTER in
 * supabase/functions/_shared/ads-sync/dashboard-rows.ts); change both together.
 */
export function shouldIncludeInAdsDashboardAggregate(
  data: Record<string, unknown> | undefined | null,
  integrationType?: string | null,
): boolean {
  if (integrationType && !isAdsIntegrationType(integrationType)) {
    return true;
  }
  return resolveRecordEntityLevel(data) === "campaign";
}

export function filterCampaignLevelAdsRecords<
  T extends { data?: RawAdsMetricData | null },
>(records: Array<T>, integrationType?: string | null): Array<T> {
  if (!isAdsIntegrationType(integrationType)) {
    return records;
  }
  return records.filter((record) =>
    shouldIncludeInAdsDashboardAggregate(record.data, integrationType),
  );
}

export function filterRecordsByEntityLevel<
  T extends { data?: RawAdsMetricData | null },
>(records: Array<T>, level: AdsEntityLevel): Array<T> {
  return records.filter(
    (record) => resolveRecordEntityLevel(record.data) === level,
  );
}

export function getEntityDisplayName(
  data: RawAdsMetricData | undefined | null,
  level: AdsEntityLevel,
): string {
  const d = data || {};
  if (level === "ad") {
    const name = String(d.ad_name || d.ad_id || "ללא שם");
    const adset = String(d.adset_name || d.ad_group_name || "").trim();
    const campaign = String(d.campaign_name || d.campaign || "").trim();
    // Same creative is often duplicated across ad sets/campaigns — show parents.
    const parts = [name];
    if (adset && adset !== name) {
      parts.push(adset);
    }
    if (campaign && campaign !== name && campaign !== adset) {
      parts.push(campaign);
    }
    return parts.join(" · ");
  }
  if (level === "adset") {
    const name = String(
      d.adset_name ||
        d.ad_group_name ||
        d.adset_id ||
        d.ad_group_id ||
        "ללא שם",
    );
    const campaign = String(d.campaign_name || d.campaign || "").trim();
    return campaign && campaign !== name ? `${name} · ${campaign}` : name;
  }
  return String(d.campaign_name || d.campaign || "ללא שם");
}

export function getEntityGroupKey(
  data: RawAdsMetricData | undefined | null,
  level: AdsEntityLevel,
): string {
  const d = data || {};
  if (level === "ad") {
    return String(d.ad_id || d.ad_name || getEntityDisplayName(d, level));
  }
  if (level === "adset") {
    return String(
      d.adset_id ||
        d.ad_group_id ||
        d.adset_name ||
        d.ad_group_name ||
        getEntityDisplayName(d, level),
    );
  }
  return String(
    d.campaign_id ||
      d.campaign_name ||
      d.campaign ||
      getEntityDisplayName(d, level),
  );
}

export function recordMatchesEntitySearch(
  data: RawAdsMetricData | undefined | null,
  level: AdsEntityLevel,
  searchTerm: string,
): boolean {
  const term = searchTerm.trim().toLowerCase();
  if (!term) {
    return true;
  }
  const name = getEntityDisplayName(data, level).toLowerCase();
  if (name.includes(term)) {
    return true;
  }
  const campaignName = String(
    data?.campaign_name || data?.campaign || "",
  ).toLowerCase();
  if (level !== "campaign" && campaignName.includes(term)) {
    return true;
  }
  const adsetName = String(
    data?.adset_name || data?.ad_group_name || "",
  ).toLowerCase();
  if (level === "ad" && adsetName.includes(term)) {
    return true;
  }
  return false;
}

/** Keep provider name fields only when their stored value is text. */
function optionalString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

/** Aggregate Facebook insight records at campaign/adset/ad granularity. */
export function aggregateFacebookRecordsAtLevel(
  records: Array<{ data?: AdsMetricData | null }>,
  level: AdsEntityLevel,
): Array<FacebookCampaignRow> {
  if (level === "campaign") {
    return aggregateFacebookCampaignsFromRecords(records);
  }

  const map: Record<
    string,
    FacebookCampaignRow & { key: string; followers: FacebookFollowerTotals }
  > = {};
  const types: Record<
    string,
    ReturnType<typeof addFacebookCampaignTypeRow>
  > = {};
  records.forEach((record) => {
    const d = record.data || {};
    const key = getEntityGroupKey(d, level);
    const name = getEntityDisplayName(d, level);
    if (!map[key]) {
      map[key] = {
        key,
        name,
        impressions: 0,
        clicks: 0,
        spend: 0,
        leads: 0,
        purchases: 0,
        purchase_value: 0,
        add_to_cart: 0,
        campaign_type: d.campaign_type,
        followers: emptyFacebookFollowers(),
      };
    }
    // An ad set or ad takes its campaign's type, decided as for the campaign.
    types[key] = addFacebookCampaignTypeRow(
      types[key] ?? { configured: null, stored: "other" },
      d,
    );
    map[key].impressions += Number(d.impressions) || 0;
    map[key].clicks += Number(d.clicks) || 0;
    map[key].spend += getSpendFromData(d);
    map[key].leads += getLeadsFromData(d);
    map[key].purchases += getAdsPurchasesFromData(d);
    map[key].purchase_value += getRevenueFromData(d);
    map[key].add_to_cart += Number(d.add_to_cart) || 0;
    map[key].followers = addFacebookFollowers(map[key].followers, d);
  });

  for (const [key, type] of Object.entries(types)) {
    const campaignType = type.configured ?? type.stored;
    if (campaignType !== "other") {
      map[key].campaign_type = campaignType;
    }
  }

  return Object.values(map).sort((a, b) => b.spend - a.spend);
}

/** Aggregate Google Ads records at campaign/adset/ad granularity. */
export function aggregateGoogleRecordsAtLevel(
  records: Array<{ data?: AdsMetricData | null }>,
  level: AdsEntityLevel,
): Array<AdsEntityRow> {
  const map: Record<string, AdsEntityRow> = {};

  records.forEach((record) => {
    const d = record.data || {};
    const key = getEntityGroupKey(d, level);
    const name = getEntityDisplayName(d, level);
    if (!map[key]) {
      map[key] = {
        key,
        name,
        campaign_name: optionalString(d.campaign_name),
        adset_name:
          optionalString(d.adset_name) || optionalString(d.ad_group_name),
        impressions: 0,
        clicks: 0,
        spend: 0,
        cost: 0,
        leads: 0,
        conversions: 0,
        conversions_value: 0,
        purchases: 0,
        purchase_value: 0,
        add_to_cart: 0,
        verified_leads: 0,
        roas_sum: 0,
        roas_count: 0,
        all_conversions: 0,
        all_conversions_value: 0,
      };
    }
    map[key].impressions += Number(d.impressions) || 0;
    map[key].clicks += Number(d.clicks) || 0;
    const cost = Number(d.cost) || 0;
    map[key].cost! += cost;
    map[key].spend += cost;
    const conversions = Number(d.conversions) || Number(d.purchases) || 0;
    map[key].conversions! += conversions;
    map[key].leads += getLeadsFromData(d);
    const convValue =
      Number(d.conversions_value) || Number(d.purchase_value) || 0;
    map[key].conversions_value! += convValue;
    map[key].purchase_value += convValue;
    map[key].purchases += getAdsPurchasesFromData(d);
    map[key].add_to_cart += Number(d.add_to_cart) || 0;
    map[key].verified_leads! += Number(d.verified_leads) || 0;
    map[key].all_conversions! += Number(d.all_conversions) || 0;
    map[key].all_conversions_value! += Number(d.all_conversions_value) || 0;
    if (d.roas) {
      map[key].roas_sum! += Number(d.roas) || 0;
      map[key].roas_count! += 1;
    }
  });

  return Object.values(map)
    .map((row) => ({ ...row, leads: Math.round(row.leads) }))
    .sort((a, b) => b.spend - a.spend);
}

export function hasEntityLevelData(
  records: Array<{ data?: AdsMetricData | null }>,
  level: AdsEntityLevel,
): boolean {
  if (level === "campaign") {
    return records.length > 0;
  }
  return records.some(
    (record) => resolveRecordEntityLevel(record.data) === level,
  );
}

export type AdsEntityRow = {
  key: string;
  name: string;
  campaign_name?: string;
  adset_name?: string;
  impressions: number;
  clicks: number;
  spend: number;
  leads: number;
  purchases: number;
  purchase_value: number;
  add_to_cart: number;
  campaign_type?: string;
  conversions?: number;
  conversions_value?: number;
  cost?: number;
  verified_leads?: number;
  roas_sum?: number;
  roas_count?: number;
  all_conversions?: number;
  all_conversions_value?: number;
};
