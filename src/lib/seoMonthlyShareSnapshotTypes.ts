import type { SeoMonthlyWork } from "@/lib/seoMonthlyWork";

export type SeoShareMetric = {
  key: string;
  label: string;
  value: number;
  prevValue?: number;
};

export type SeoShareKeyword = {
  keyword: string;
  position: number | null;
  volume?: number | null;
  prevPosition?: number | null;
  url?: string;
  /** Search Console figures for the report month. */
  clicks?: number | null;
  impressions?: number | null;
  /** Same keyword at the start of the campaign, for the "since we started" column. */
  baseClicks?: number | null;
  baseImpressions?: number | null;
  basePosition?: number | null;
};

export type SeoShareSearchTotals = {
  clicks: number;
  impressions: number;
  /** Click-weighted average position, or null when there is no data. */
  position: number | null;
  keywords: number;
  top3: number;
  top10: number;
  top20: number;
};

export type SeoShareSearch = {
  totals: SeoShareSearchTotals;
  prev?: SeoShareSearchTotals;
  /** Totals for the first month of the campaign. */
  base?: SeoShareSearchTotals;
  baseLabel?: string;
};

export type SeoShareRecentLink = {
  id: string;
  url: string;
  anchor?: string;
  notes?: string;
  month: string;
  monthLabel: string;
};

export type SeoMonthlyShareSnapshot = {
  version: 1;
  clientName: string;
  domain?: string;
  month: string;
  monthLabel: string;
  status: "up" | "stable" | "down";
  work: SeoMonthlyWork;
  metrics: Array<SeoShareMetric>;
  keywords: Array<SeoShareKeyword>;
  /** Search Console performance for the month (absent when GSC isn't connected). */
  search?: SeoShareSearch;
  /** External links from the last three months, newest first. */
  recentLinks?: Array<SeoShareRecentLink>;
  generatedAt: string;
};

export type GscRow = {
  keyword: string;
  clicks?: number;
  impressions?: number;
  position?: number;
  ctr?: number;
};
