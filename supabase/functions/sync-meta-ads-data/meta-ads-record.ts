/** One report row as the table's crm_records store it. */
export interface MetaAdsRecord {
  date: string;
  campaign_name: string;
  campaign_id: string;
  impressions: number;
  clicks: number;
  ctr: number;
  cpc: number;
  cost: number;
  conversions: number;
  cost_per_conversion: number;
  roas: number;
}
