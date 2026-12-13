import { format } from "date-fns";
import { he } from "date-fns/locale";
import { parseSeoMonthlyWork } from "@/lib/seoMonthlyWork";
import type { SeoShareRecentLink } from "@/lib/seoMonthlyShareSnapshot";
import type { PriorMonthWork } from "./monthlyWorkTypes";

/** A link row as stored in a month's work log. */
interface LinkLike {
  id?: string;
  url?: string;
  anchor?: string;
  notes?: string;
}

/** "MMMM yyyy" in Hebrew, or the raw month when it does not parse. */
function monthLabelOf(month: string): string {
  try {
    return format(new Date(`${month}T12:00:00`), "MMMM yyyy", { locale: he });
  } catch {
    return month;
  }
}

/**
 * External links over a three-month window, each URL once, newest month
 * first. The selected month's links come from the given (live) work so
 * unsaved rows show too; its saved row is skipped.
 */
export function collectRecentLinks(
  currentLinks: Array<LinkLike>,
  selectedMonth: string,
  priorMonthsWork: Array<PriorMonthWork> | undefined,
): Array<SeoShareRecentLink> {
  const out: Array<SeoShareRecentLink> = [];
  const seen = new Set<string>();
  function push(month: string, link: LinkLike) {
    const url = (link.url || "").trim();
    if (!url || seen.has(url.toLowerCase())) {
      return;
    }
    seen.add(url.toLowerCase());
    out.push({
      id: link.id || `${month}-${url}`,
      url,
      anchor: link.anchor?.trim() || undefined,
      notes: link.notes?.trim() || undefined,
      month,
      monthLabel: monthLabelOf(month),
    });
  }
  for (const link of currentLinks) {
    push(selectedMonth, link);
  }
  for (const row of priorMonthsWork || []) {
    const month = row.month.slice(0, 10);
    if (month === selectedMonth) {
      continue;
    }
    for (const link of parseSeoMonthlyWork(row.work).links) {
      push(month, link);
    }
  }
  return out.sort((a, b) => b.month.localeCompare(a.month));
}
