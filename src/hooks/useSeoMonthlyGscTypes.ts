import type { GscKeywordData } from "@/components/dynamic-tables/seo/GscIntegration";

export type SeoMonthlyGscPeriods = {
  /** Search Console rows for the selected month. */
  current: Array<GscKeywordData>;
  /** Rows for the month before the selected one. */
  prev: Array<GscKeywordData>;
  /** Rows for the first month of the campaign (the "since we started" baseline). */
  baseline: Array<GscKeywordData>;
};

export type SeoMonthlyGscResult = SeoMonthlyGscPeriods & {
  siteUrl: string | null;
  /** First day of the baseline month, or null when there is nothing to compare to. */
  baselineMonth: string | null;
  isLoading: boolean;
  isAvailable: boolean;
};
