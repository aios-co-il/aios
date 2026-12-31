/** Public origin of shared SEO monthly report links. */
export const SHARE_ORIGIN = "https://aios.co.il";

/** Trend the team marks for the month. */
export type SeoMonthStatus = "up" | "stable" | "down";

/** Client fields the monthly report and its share token need. */
export interface MonthlyClientRow {
  id: string;
  name: string;
  website: string | null;
  tenant_id: string | null;
}

/** Saved work log of one client and month. */
export interface MonthlyWorkRow {
  id: string;
  month: string;
  status: SeoMonthStatus;
  notes: string | null;
  work: unknown;
  tenant_id: string;
}

/** Work log of an earlier month, read for its links. */
export interface PriorMonthWork {
  month: string;
  work: unknown;
}

/** Public share of the month's report. */
export interface MonthlyShareRow {
  share_token: string;
  is_active: boolean;
  updated_at: string;
}

/** One option of the month picker. */
export interface MonthOption {
  value: string;
  label: string;
}
