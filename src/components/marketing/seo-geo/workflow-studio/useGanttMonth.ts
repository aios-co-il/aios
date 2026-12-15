import { useMemo, useState } from "react";
import { eachDayOfInterval, endOfMonth, format, startOfMonth } from "date-fns";
import type { SeoGeoCalendarEntry } from "@/lib/seoGeoDb";

/** The gantt's month, its days, its entries in date order, and all entries by day. */
export function useGanttMonth(entries: Array<SeoGeoCalendarEntry>) {
  const [month, setMonth] = useState(startOfMonth(new Date()));
  const monthKey = format(month, "yyyy-MM");
  const monthEntries = useMemo(
    () =>
      entries
        .filter((e) => e.scheduled_date.startsWith(monthKey))
        .sort((a, b) => a.scheduled_date.localeCompare(b.scheduled_date)),
    [entries, monthKey],
  );
  const days = useMemo(
    () =>
      eachDayOfInterval({ start: startOfMonth(month), end: endOfMonth(month) }),
    [month],
  );
  const byDay = useMemo(() => {
    const map = new Map<string, Array<SeoGeoCalendarEntry>>();
    for (const entry of entries) {
      const key = entry.scheduled_date.slice(0, 10);
      map.set(key, [...(map.get(key) ?? []), entry]);
    }
    return map;
  }, [entries]);
  return { month, setMonth, monthEntries, days, byDay };
}
