import type { FacebookCampaignType } from "../meta-ads/campaign-objectives.ts";
import type { AdsEntityLevel } from "../ads-sync/levels.ts";

export interface CampaignStatus {
  id: string;
  name: string;
  effective_status: string;
  configured_status: string;
  objective?: string | null;
  updated_time?: string | null;
}

export interface InsightRecord {
  date: string;
  /** Granularity of this row — defaults to campaign for legacy rows. */
  entity_level?: AdsEntityLevel;
  campaign_id: string;
  campaign_name: string;
  adset_id?: string;
  adset_name?: string;
  ad_id?: string;
  ad_name?: string;
  impressions: number;
  reach: number;
  frequency: number;
  clicks: number;
  link_clicks: number;
  conversations: number;
  video_views: number;
  post_engagements: number;
  results: number | null;
  result_kind: string | null;
  /** Hebrew label of the campaign's configured result (e.g. "התחלות תשלום"). */
  result_label: string | null;
  lp_or_form_views: number;
  cpm: number;
  ctr: number;
  leads: number;
  form_leads: number;
  cost_per_lead: number;
  spend: number;
  purchases: number;
  purchase_value: number;
  add_to_cart: number;
  roas: number;
  campaign_objective: string | null;
  optimization_goal: string | null;
  campaign_type: FacebookCampaignType;
  /** Facebook Page and Instagram profile follows attributed to the ads. */
  new_followers: number;
  /** Where the ad set sends people (WEBSITE, FACEBOOK_PAGE, INSTAGRAM_PROFILE, …). */
  destination_type: string | null;
  effective_status?: string | null;
  configured_status?: string | null;
  updated_time?: string | null;
}
