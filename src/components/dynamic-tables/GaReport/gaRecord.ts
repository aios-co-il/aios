import { isWithinInterval, parseISO } from "date-fns";
import type { GaDateRange } from "./gaDatePreset";

/** One GA crm_records row; GA report fields stay loose. */
export interface GaRecord {
  id: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- GA report rows carry many loosely typed fields
  data: Record<string, any>;
}

/** A number from a GA field: numbers as-is, strings stripped to digits, else 0. */
export function toNumber(value: unknown): number {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : 0;
  }
  if (value === null || value === undefined) {
    return 0;
  }
  const cleaned = String(value).replace(/[^0-9.-]/g, "");
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : 0;
}

/** Whether an ISO date falls in the range, counting both days in full. */
function dateInRange(date: string, range: GaDateRange): boolean {
  const recordDate = parseISO(date);
  const start = new Date(range.start);
  start.setHours(0, 0, 0, 0);
  const end = new Date(range.end);
  end.setHours(23, 59, 59, 999);
  return isWithinInterval(recordDate, { start, end });
}

/**
 * Rows of one report type dated inside the range. An undated row, or one
 * whose date cannot be read, is kept only when `keepUndated` is set.
 */
export function recordsInRange(
  records: Array<GaRecord>,
  reportType: string,
  range: GaDateRange,
  keepUndated = false,
): Array<GaRecord> {
  return records.filter((r) => {
    if (r.data.report_type !== reportType) {
      return false;
    }
    if (!r.data.date) {
      return keepUndated;
    }
    try {
      return dateInRange(r.data.date, range);
    } catch {
      return keepUndated;
    }
  });
}

/** The period of the same length that ends just before the current one. */
export function previousGaRange(current: GaDateRange): GaDateRange {
  const durationMs = current.end.getTime() - current.start.getTime();
  const prevEnd = new Date(current.start.getTime() - 1);
  const prevStart = new Date(prevEnd.getTime() - durationMs);
  return { start: prevStart, end: prevEnd };
}

/** A count in Hebrew number format. */
export function formatGaNumber(num: number): string {
  return new Intl.NumberFormat("he-IL").format(num);
}

/** An amount in whole shekels. */
export function formatGaCurrency(num: number): string {
  return new Intl.NumberFormat("he-IL", {
    style: "currency",
    currency: "ILS",
    maximumFractionDigits: 0,
  }).format(num);
}

/** Chart colours, one per source in order. */
export const GA_COLORS = [
  "#3B82F6", // blue
  "#10B981", // emerald
  "#F59E0B", // amber
  "#EF4444", // red
  "#8B5CF6", // violet
  "#EC4899", // pink
  "#06B6D4", // cyan
  "#F97316", // orange
  "#14B8A6", // teal
  "#6366F1", // indigo
];
