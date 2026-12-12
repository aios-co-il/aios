import type { GscDateRange } from "./gscTypes";

const DATE_RANGE_DAYS: Record<GscDateRange, number> = {
  "28d": 28,
  "3m": 90,
  "12m": 365,
};

/** Hebrew label of each date range in the in-card selector. */
export const DATE_RANGE_LABELS: Record<GscDateRange, string> = {
  "28d": "חודש אחרון",
  "3m": "3 חודשים",
  "12m": "שנה",
};

/** Start and end dates (YYYY-MM-DD) of a range that ends today. */
export function computeRange(range: GscDateRange): {
  startDate: string;
  endDate: string;
} {
  const days = DATE_RANGE_DAYS[range];
  const end = new Date();
  const start = new Date(end.getTime() - days * 24 * 60 * 60 * 1000);
  return {
    startDate: start.toISOString().split("T")[0],
    endDate: end.toISOString().split("T")[0],
  };
}

/** The date `days` days before today, as YYYY-MM-DD. */
export function dateMinus(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().split("T")[0];
}
