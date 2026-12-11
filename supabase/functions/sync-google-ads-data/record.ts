import type { GoogleCampaignGoal } from "../_shared/campaign-goal/google-classify.ts";
import type { GoogleAdContent } from "./ad-content.ts";

/** One report row: a campaign, ad group or ad on one day. */
export interface GoogleAdsRecord extends GoogleAdContent {
  date: string;
  entity_level?: "campaign" | "adset" | "ad";
  campaign_id: string;
  campaign_name: string;
  adset_id?: string;
  adset_name?: string;
  ad_id?: string;
  ad_name?: string;
  impressions: number;
  clicks: number;
  ctr: number;
  cpc: number;
  cost: number;
  conversions: number;
  conversions_value: number;
  /** Secondary/all conversion actions (not used for primary KPI; stored for diagnostics). */
  all_conversions: number;
  all_conversions_value: number;
  cost_per_conversion: number;
  roas: number;
  /**
   * Add-to-cart conversions, from the ADD_TO_CART conversion action category.
   * Left undefined when the account tracks no add-to-cart action at all, so the
   * report can tell "not tracked" apart from "nobody added to cart".
   */
  add_to_cart?: number;
  /** Phone calls Google left out of conversions, already added to them. */
  added_call_leads?: number;
  /** A sales campaign's leads (calls, forms...), shown apart from purchases. */
  leads?: number;
  /** Campaign type (PERFORMANCE_MAX, SEARCH, SHOPPING…) and bidding, for goal detection. */
  campaign_channel_type?: string;
  bidding_strategy_type?: string;
  /** What the campaign converts on, from its conversion goals: drives the pulse goal. */
  conversion_goal?: GoogleCampaignGoal;
  /** Verified leads from the connected WordPress site (Elementor submissions). */
  verified_leads?: number;
  /** The site URL the leads were verified against, for transparency. */
  verified_source?: string;
}
