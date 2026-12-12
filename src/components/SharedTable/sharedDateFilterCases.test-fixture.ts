import { prng } from "@/components/dynamic-tables/category-sync/categorySyncCases.test-fixture";
import type { SharedDateSelection } from "./useSharedTableData";

/** Picks one item of `list`. */
function pickOf<T>(r: () => number, list: ReadonlyArray<T>): T {
  return list[Math.floor(r() * list.length)];
}

/** A day this many days before the pinned 11.12.2026. */
function daysAgo(n: number): Date {
  return new Date(2026, 11, 11 - n);
}

/** One seeded filter: its starting selection and the clicks to make. */
export function sharedDateFilterCase(seed: number): {
  value: SharedDateSelection;
  clicks: Array<number>;
  /** Months to page the start calendar back to the 400-day edge, or 0. */
  monthsBack: number;
} {
  const r = prng(seed * 3907 + 19);
  const value: SharedDateSelection = pickOf<SharedDateSelection>(r, [
    { filter: "last_7_days" },
    { filter: "this_month" },
    { filter: "no-such-filter" },
    { filter: "custom" },
    { filter: "custom", customStart: daysAgo(20), customEnd: daysAgo(3) },
    { filter: "custom", customStart: daysAgo(500), customEnd: daysAgo(450) },
    { filter: "custom", customStart: daysAgo(40) },
    // Exactly 400 days, both ends counted: each calendar shows the edge day.
    { filter: "custom", customStart: daysAgo(420), customEnd: daysAgo(21) },
  ]);
  const clicks = Array.from({ length: 10 }, () => r());
  const edge = value.customStart?.getTime() === daysAgo(420).getTime();
  return { value, clicks, monthsBack: edge ? pickOf(r, [13, 14]) : 0 };
}
