import { AD_CONTENT_GAQL_FIELDS } from "../ad-content.ts";

const GAQL_METRICS = `
        metrics.impressions,
        metrics.clicks,
        metrics.ctr,
        metrics.average_cpc,
        metrics.cost_micros,
        metrics.conversions,
        metrics.conversions_value,
        metrics.all_conversions,
        metrics.all_conversions_value,
        metrics.cost_per_conversion`;

/**
 * Daily campaign performance. Primary KPIs use `metrics.conversions` /
 * `conversions_value` to match the Google Ads UI "Conversions" / "Conv. value"
 * columns (primary-for-goal actions only).
 */
export function campaignQuery(startIso: string, endIso: string): string {
  return `
      SELECT
        segments.date,
        campaign.id,
        campaign.name,
        campaign.advertising_channel_type,
        campaign.bidding_strategy_type,
        ${GAQL_METRICS}
      FROM campaign
      WHERE segments.date BETWEEN '${startIso}' AND '${endIso}'
      ORDER BY segments.date DESC
    `;
}

/** Daily ad group performance. */
export function adGroupQuery(startIso: string, endIso: string): string {
  return `
      SELECT
        segments.date,
        campaign.id,
        campaign.name,
        ad_group.id,
        ad_group.name,
        ${GAQL_METRICS}
      FROM ad_group
      WHERE segments.date BETWEEN '${startIso}' AND '${endIso}'
      ORDER BY segments.date DESC
    `;
}

/** Daily ad performance, with the ad's copy for the report's ad card. */
export function adQuery(startIso: string, endIso: string): string {
  return `
      SELECT
        segments.date,
        campaign.id,
        campaign.name,
        ad_group.id,
        ad_group.name,
        ad_group_ad.ad.id,
        ad_group_ad.ad.name,${AD_CONTENT_GAQL_FIELDS},
        ${GAQL_METRICS}
      FROM ad_group_ad
      WHERE segments.date BETWEEN '${startIso}' AND '${endIso}'
      ORDER BY segments.date DESC
    `;
}

/** Each campaign's status and primary status, for David's status rules. */
export const STATUS_QUERY = `
        SELECT
          campaign.id,
          campaign.name,
          campaign.status,
          campaign.primary_status,
          campaign.primary_status_reasons
        FROM campaign
        WHERE campaign.status != 'REMOVED'
      `;
