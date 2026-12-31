import { prng } from "@/components/dynamic-tables/category-sync/categorySyncCases.test-fixture";
import type { AggregatedData, GscQueryRow, LangFilter } from "./gscQueries";

/** Records one observable effect. */
export function rec(kind: string, v?: unknown) {
  gd.log.push(kind + " " + JSON.stringify(v ?? null));
}

const QUERIES = [
  "רופא שיניים",
  "dental implants",
  "השתלות שיניים מחיר",
  "acme",
  "teeth whitening tel aviv",
  "יישור שיניים",
  "acme dental clinic",
  "כתר זירקוניה",
];

/** Picks one item of `list`. */
function pickOf<T>(r: () => number, list: ReadonlyArray<T>): T {
  return list[Math.floor(r() * list.length)];
}

/** Seeded per-query sums. */
function queries(r: () => number): Array<GscQueryRow> {
  return Array.from({ length: Math.floor(r() * 7) }, () => ({
    query: pickOf(r, QUERIES),
    clicks: Math.floor(r() * 90),
    impressions: Math.floor(r() * 4000),
    ctr: Math.round(r() * 1000) / 100,
    position: Math.round((1 + r() * 40) * 10) / 10,
  }));
}

/** A seeded crm-records answer, or null / loading. */
function answer(r: () => number): {
  data: AggregatedData | null;
  isLoading: boolean;
} {
  const kind = pickOf(r, ["data", "data", "data", "empty", "none", "loading"]);
  if (kind === "loading" || kind === "none") {
    return { data: null, isLoading: kind === "loading" };
  }
  const qs = kind === "empty" ? [] : queries(r);
  return {
    isLoading: false,
    data: {
      queries: qs,
      totals: {
        clicks: Math.floor(r() * 500),
        impressions: Math.floor(r() * 20000),
        avgCtr: Math.round(r() * 500) / 100,
        firstPageQueries: Math.floor(r() * 20),
        totalQueries: qs.length,
      },
      totalRecords: kind === "empty" ? 0 : 1 + Math.floor(r() * 30),
    },
  };
}

/** One seeded dashboard: props, answers per date filter and the actions. */
export function gscDashboardCase(seed: number) {
  const r = prng(seed * 9371 + 17);
  return {
    props: {
      tableId: "t-1",
      initialLangFilter: pickOf<LangFilter | undefined>(r, [
        undefined,
        "all",
        "he",
        "en",
      ]),
      seedTrackedKeywords: pickOf(r, [
        undefined,
        [],
        ["acme", "רופא שיניים"],
        ["  ", "dental implants"],
      ]),
      trackedAhrefsPositions: pickOf<Record<string, number> | undefined>(r, [
        undefined,
        {},
        { acme: 4, "dental implants": 12 },
      ]),
    },
    forceIrrelevant: pickOf(r, [[], ["acme"]]),
    answers: { last_7_days: answer(r), other: answer(r) },
    relang: pickOf<LangFilter | undefined>(r, [undefined, "all", "he", "en"]),
    actions: Array.from({ length: 6 }, () => [r(), r()]),
  };
}

/** Every data read and parent callback of the current flow. */
export const gd: {
  c: ReturnType<typeof gscDashboardCase>;
  log: Array<string>;
} = { c: gscDashboardCase(0), log: [] };
