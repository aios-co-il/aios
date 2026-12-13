import { prng } from "@/components/dynamic-tables/category-sync/categorySyncCases.test-fixture";
import type {
  GscQueryRow,
  GscSortColumn,
  LangFilter,
  RankOptions,
} from "./gscQueries";

/** Picks one item of `list`. */
function pickOf<T>(r: () => number, list: ReadonlyArray<T>): T {
  return list[Math.floor(r() * list.length)];
}

const QUERIES = [
  "רופא שיניים",
  "dental implants",
  "Dental Implants",
  "acme",
  "השתלות שיניים מחיר",
  "123",
  "",
  "teeth עברית mix",
  "acme dental",
  "SEO TLV",
  "כתר",
];

/** One seeded call set: queries, the view and the tracked phrases. */
export function gscQueriesCase(seed: number) {
  const r = prng(seed * 7121 + 3);
  const queries: Array<GscQueryRow> = Array.from(
    { length: Math.floor(r() * 9) },
    () => ({
      query: pickOf(r, QUERIES),
      clicks: Math.floor(r() * 50),
      impressions: Math.floor(r() * 2000),
      ctr: Math.round(r() * 1000) / 100,
      position: pickOf(r, [1, 2.4, 9.6, 10.5, 19.9, 20.4, 35, 0]),
    }),
  );
  const tracked = pickOf(r, [
    [],
    ["acme"],
    ["dental implants", "כתר"],
    ["  ACME  "],
  ]);
  const rankOpts = {
    tracked,
    forceIrrelevant: pickOf(r, [[], ["acme"]]),
    ahrefsPositions: pickOf(r, [{}, { acme: 3, "dental implants": 40 }]),
  } as RankOptions;
  return {
    queries,
    tracked,
    view: {
      langFilter: pickOf<LangFilter>(r, ["all", "he", "en"]),
      trackedOnly: pickOf(r, [null, [], tracked]),
      search: pickOf(r, ["", "  ", "ACME", "שיניים", "den"]),
      sortBy: pickOf<GscSortColumn>(r, [
        "position",
        "clicks",
        "impressions",
        "ctr",
      ]),
      sortOrder: pickOf<"asc" | "desc">(r, ["asc", "desc"]),
      rankOpts,
    },
    ahrefs: pickOf<Record<string, number>>(r, [
      {},
      { acme: 4, "dental implants": 12, כתר: 0 },
    ]),
  };
}
