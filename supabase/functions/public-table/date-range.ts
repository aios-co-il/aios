/**
 * Mirror of getDateRange logic in src/pages/DynamicTableView.tsx
 * (the internal report). MUST stay in sync so the public share link
 * shows the exact same numbers as the internal view.
 *
 * Notably: "last_N_days" includes today for ads reports — same as
 * the internal view and Meta/Google report expectations.
 */
export function getDateRange(filter: string): {
  startDate: string | null;
  endDate: string | null;
} {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  switch (filter) {
    case "all":
      return { startDate: null, endDate: null };
    case "today":
      return { startDate: fmt(today), endDate: fmt(today) };
    case "yesterday": {
      const y = subDays(today, 1);
      return { startDate: fmt(y), endDate: fmt(y) };
    }
    case "this_week": {
      // Week starts on Sunday (weekStartsOn: 0 in DynamicTableView)
      const start = new Date(today);
      start.setDate(today.getDate() - today.getDay());
      return { startDate: fmt(start), endDate: fmt(today) };
    }
    case "last_week": {
      const startOfThisWeek = new Date(today);
      startOfThisWeek.setDate(today.getDate() - today.getDay());
      const endLW = subDays(startOfThisWeek, 1);
      const startLW = subDays(endLW, 6);
      return { startDate: fmt(startLW), endDate: fmt(endLW) };
    }
    case "last_7_days":
      // Match Facebook's "Last 7 days": 7 full days ending yesterday.
      return {
        startDate: fmt(subDays(today, 7)),
        endDate: fmt(subDays(today, 1)),
      };
    case "last_9_days":
      return {
        startDate: fmt(subDays(today, 9)),
        endDate: fmt(subDays(today, 1)),
      };
    case "last_14_days":
      return {
        startDate: fmt(subDays(today, 14)),
        endDate: fmt(subDays(today, 1)),
      };
    case "last_30_days":
      return {
        startDate: fmt(subDays(today, 30)),
        endDate: fmt(subDays(today, 1)),
      };
    case "last_60_days":
      return {
        startDate: fmt(subDays(today, 60)),
        endDate: fmt(subDays(today, 1)),
      };
    case "last_70_days":
      return {
        startDate: fmt(subDays(today, 70)),
        endDate: fmt(subDays(today, 1)),
      };
    case "last_90_days":
      return {
        startDate: fmt(subDays(today, 90)),
        endDate: fmt(subDays(today, 1)),
      };
    case "last_120_days":
      return {
        startDate: fmt(subDays(today, 120)),
        endDate: fmt(subDays(today, 1)),
      };
    case "last_180_days":
      return {
        startDate: fmt(subDays(today, 180)),
        endDate: fmt(subDays(today, 1)),
      };
    case "last_365_days":
      return {
        startDate: fmt(subDays(today, 365)),
        endDate: fmt(subDays(today, 1)),
      };
    case "this_month":
      return {
        startDate: fmt(new Date(now.getFullYear(), now.getMonth(), 1)),
        endDate: fmt(today),
      };
    case "last_month":
      return {
        startDate: fmt(new Date(now.getFullYear(), now.getMonth() - 1, 1)),
        endDate: fmt(new Date(now.getFullYear(), now.getMonth(), 0)),
      };
    default:
      // Default mirrors internal default: last_30_days. A "custom" filter
      // without its days lands here; with them, parseRequestRange serves them.
      return {
        startDate: fmt(subDays(today, 30)),
        endDate: fmt(subDays(today, 1)),
      };
  }
}

/** Formats a date as yyyy-MM-dd in local time. */
function fmt(d: Date): string {
  // Format as yyyy-MM-dd in local time (matches DynamicTableView's format(d, 'yyyy-MM-dd'))
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** The day `days` before `base`, at midnight. */
function subDays(base: Date, days: number): Date {
  const d = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  d.setDate(d.getDate() - days);
  return d;
}
