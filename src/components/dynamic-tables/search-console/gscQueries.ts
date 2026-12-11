import {
  gscQueriesMatch,
  normalizeGscQuery,
  top20DisplayPosition,
  trackedPhraseRank,
} from "@/lib/gscPosition";

export type LangFilter = "all" | "he" | "en";

/** One query of the aggregated crm-records answer. */
export type GscQueryRow = {
  query: string;
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
};

/** The crm-records `aggregated=search_console` answer. */
export interface AggregatedData {
  queries: Array<GscQueryRow>;
  totals: {
    clicks: number;
    impressions: number;
    avgCtr: number;
    firstPageQueries: number;
    totalQueries: number;
  };
  totalRecords: number;
}

/** What decides the rank a query shows: tracked phrases, manual marks, Ahrefs ranks. */
export type RankOptions = Parameters<typeof trackedPhraseRank>[2];

/** The column the query table sorts by. */
export type GscSortColumn = "position" | "clicks" | "impressions" | "ctr";

const HEBREW_REGEX = /[֐-׿]/;
const ENGLISH_REGEX = /[A-Za-z]/;

/** How many queries are Hebrew, English (no Hebrew letters) and in total. */
export function languageCounts(queries: Array<GscQueryRow>) {
  let he = 0;
  let en = 0;
  for (const row of queries) {
    const text = row.query || "";
    if (HEBREW_REGEX.test(text)) {
      he++;
    } else if (ENGLISH_REGEX.test(text)) {
      en++;
    }
  }
  return { he, en, all: queries.length };
}

/**
 * The table's queries: by language, tracked-only, search text, then sorted.
 * Queries without a shown rank sort last either way.
 */
export function tableQueries(
  queries: Array<GscQueryRow>,
  view: {
    langFilter: LangFilter;
    trackedOnly: Array<string> | null;
    search: string;
    sortBy: GscSortColumn;
    sortOrder: "asc" | "desc";
    rankOpts: RankOptions;
  },
): Array<GscQueryRow> {
  let rows = queries.filter((row) =>
    matchesLanguage(row.query, view.langFilter),
  );
  const tracked = view.trackedOnly;
  if (tracked && tracked.length > 0) {
    rows = rows.filter((r) => tracked.some((t) => gscQueriesMatch(r.query, t)));
  }
  if (view.search.trim()) {
    const needle = view.search.toLowerCase();
    rows = rows.filter((r) => r.query.toLowerCase().includes(needle));
  }
  const sign = view.sortOrder === "desc" ? -1 : 1;
  rows.sort((a, b) => {
    if (view.sortBy !== "position") {
      return sign * (a[view.sortBy] - b[view.sortBy]);
    }
    const aShown = shownRank(a, view.rankOpts);
    const bShown = shownRank(b, view.rankOpts);
    if (aShown == null || bShown == null) {
      return aShown == null ? (bShown == null ? 0 : 1) : -1;
    }
    return sign * (aShown - bShown);
  });
  return rows;
}

/** The rank a query shows, or null when it is not in the top 20. */
export function shownRank(
  row: { query: string; position: number },
  rankOpts: RankOptions,
): number | null {
  return trackedPhraseRank(row.query, row.position, rankOpts)?.position ?? null;
}

/** Each tracked phrase with its query in the full Search Console set, if any. */
export function trackedKeywordMatches(
  tracked: Array<string>,
  queries: Array<GscQueryRow>,
) {
  return tracked.map((keyword) => {
    const match = queries.find((q) => gscQueriesMatch(q.query, keyword));
    return { keyword, found: !!match, data: match || null };
  });
}

/** Queries ranked inside the top 20, as the SEO tab's Top 20 merges them. */
export function top20Rows(queries: Array<GscQueryRow>) {
  return queries.flatMap((q) => {
    const position = top20DisplayPosition(q.position);
    if (position == null || !q.query) {
      return [];
    }
    return [
      {
        keyword: q.query,
        clicks: q.clicks,
        impressions: q.impressions,
        ctr: q.ctr,
        position,
      },
    ];
  });
}

/** Tracked phrases with a stored Ahrefs rank, for a table without synced data. */
export function storedAhrefsRanks(
  tracked: Array<string>,
  ahrefsPositions: Record<string, number>,
) {
  return tracked
    .map((keyword) => ({
      keyword,
      position: ahrefsPositions[normalizeGscQuery(keyword)] ?? null,
    }))
    .filter((row) => row.position != null);
}

/** Whether a query passes the language filter. */
function matchesLanguage(query: string, filter: LangFilter): boolean {
  const text = query || "";
  if (filter === "he") {
    return HEBREW_REGEX.test(text);
  }
  if (filter === "en") {
    return ENGLISH_REGEX.test(text) && !HEBREW_REGEX.test(text);
  }
  return true;
}
