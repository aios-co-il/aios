export type AdsEntityLevel = "campaign" | "adset" | "ad";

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
