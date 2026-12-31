import type { AnalyticsReportMode } from "@/lib/analyticsReportMode";
import { prng } from "@/components/dynamic-tables/category-sync/categorySyncCases.test-fixture";

/** Records a child's props (dates as ISO, functions as "fn") when they change. */
export function logGaProps(name: string, props: object) {
  const text = JSON.stringify(props, (_k, v) =>
    typeof v === "function" ? "fn" : v,
  );
  if (ga.last.get(name) !== text) {
    ga.last.set(name, text);
    ga.log.push(name + " " + text);
  }
}

/** Picks one item of `list`. */
function pickOf<T>(r: () => number, list: ReadonlyArray<T>): T {
  return list[Math.floor(r() * list.length)];
}

const EXTERNAL = [
  undefined,
  "",
  "last_7_days",
  "this_month",
  "custom",
  "last_30_days",
  "weird",
];

/** One seeded dashboard: props, a later external filter and the clicks. */
export function gaDashboardCase(seed: number) {
  const r = prng(seed * 4447 + 23);
  /** A seeded parent range. */
  function range() {
    return pickOf(r, [
      undefined,
      { from: undefined, to: undefined },
      { from: new Date(2026, 10, 1), to: new Date(2026, 10, 20) },
    ]);
  }
  return {
    records: r() < 0.15 ? [] : [{ id: "r1", data: {} }],
    external: pickOf(r, EXTERNAL),
    externalRange: range(),
    later: r() < 0.4 ? { external: pickOf(r, EXTERNAL), range: range() } : null,
    defaultReportMode: pickOf<AnalyticsReportMode | undefined>(r, [
      undefined,
      "ecommerce",
      "leads",
    ]),
    phone: r() < 0.5,
    pages: r() < 0.5,
    clicks: Array.from({ length: 6 }, () => r()),
  };
}

/** The current case and every distinct prop set the children got. */
export const ga: {
  c: ReturnType<typeof gaDashboardCase>;
  log: Array<string>;
  last: Map<string, string>;
} = {
  c: gaDashboardCase(0),
  log: [],
  last: new Map(),
};
