import { useEffect, useMemo, useState } from "react";

import { useSeoKeywordRelevance } from "@/hooks/useSeoKeywordRelevance";

import {
  type GscDateFilter,
  GscDateRange,
} from "./search-console/GscDateRange";
import { GscKpiCards } from "./search-console/GscKpiCards";
import { GscQueriesCard } from "./search-console/GscQueriesCard";
import { GscEmptyState, GscLoadingState } from "./search-console/GscStates";
import {
  type GscSortColumn,
  type LangFilter,
  languageCounts,
  storedAhrefsRanks,
  tableQueries,
  top20Rows,
  trackedKeywordMatches,
} from "./search-console/gscQueries";
import { TrackedKeywordsCard } from "./search-console/TrackedKeywordsCard";
import { useSearchConsoleData } from "./search-console/useSearchConsoleData";
import { useTrackedKeywords } from "./search-console/useTrackedKeywords";

interface SearchConsoleDashboardProps {
  tableId: string;
  initialLangFilter?: LangFilter;
  onLangFilterChange?: (lang: LangFilter) => void;
  /** Ahrefs (or other) tracked phrases — seed the GSC "במעקב" list. */
  seedTrackedKeywords?: Array<string>;
  /** Ahrefs ranks stored on the SEO reports, including an earlier snapshot. */
  trackedAhrefsPositions?: Record<string, number>;
  /** Client id, so manual "לא רלוונטי" marks hide the same phrases as Top 20. */
  relevancePersistKey?: string;
  /**
   * Queries whose Search Console position is inside the top 20.
   * The SEO tab merges these so they show up in Top 20, not only here.
   */
  onTop20Queries?: (rows: ReturnType<typeof top20Rows>) => void;
}

/** A GSC table's dashboard: KPIs, tracked phrases and the query table. */
export function SearchConsoleDashboard({
  tableId,
  initialLangFilter,
  onLangFilterChange,
  seedTrackedKeywords = [],
  trackedAhrefsPositions = {},
  relevancePersistKey,
  onTop20Queries,
}: SearchConsoleDashboardProps) {
  // Default: sort by position ascending (best rank = lowest number = first)
  const [sortBy, setSortBy] = useState<GscSortColumn>("position");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
  const [searchFilter, setSearchFilter] = useState("");
  const [dateFilter, setDateFilter] = useState<GscDateFilter>("last_7_days");
  const [langFilter, setLangFilterState] = useState<LangFilter>(
    initialLangFilter ?? "all",
  );
  const tracked = useTrackedKeywords(seedTrackedKeywords);
  const { trackedKeywords } = tracked;
  const { forceIrrelevant } = useSeoKeywordRelevance(relevancePersistKey);
  const rankOpts = useMemo(
    () => ({
      tracked:
        trackedKeywords.length > 0 ? trackedKeywords : seedTrackedKeywords,
      forceIrrelevant,
      ahrefsPositions: trackedAhrefsPositions,
    }),
    // trackedKeywords is filled from the seed list after mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tracked.seedKey, trackedKeywords, forceIrrelevant, trackedAhrefsPositions],
  );
  const { data: aggregatedData, isLoading } = useSearchConsoleData(
    tableId,
    dateFilter,
  );
  const allQueries = aggregatedData?.queries || [];

  // Sync if parent changes saved value
  useEffect(() => {
    if (initialLangFilter && initialLangFilter !== langFilter) {
      setLangFilterState(initialLangFilter);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialLangFilter]);

  useEffect(() => {
    onTop20Queries?.(top20Rows(allQueries));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aggregatedData, onTop20Queries]);

  /** Sets the language filter and tells the parent, which saves it. */
  function setLangFilter(next: LangFilter) {
    setLangFilterState(next);
    onLangFilterChange?.(next);
  }

  /** Flips the order on the current column; a new one starts best-first. */
  function handleSortColumn(column: GscSortColumn) {
    if (sortBy === column) {
      setSortOrder((o) => (o === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(column);
      setSortOrder(column === "position" ? "asc" : "desc");
    }
  }

  if (isLoading) {
    return <GscLoadingState />;
  }
  if (!aggregatedData || aggregatedData.totalRecords === 0) {
    const phrases =
      trackedKeywords.length > 0 ? trackedKeywords : seedTrackedKeywords;
    return (
      <GscEmptyState
        stored={storedAhrefsRanks(phrases, trackedAhrefsPositions)}
      />
    );
  }

  const matches = trackedKeywordMatches(trackedKeywords, allQueries);
  const rows = tableQueries(allQueries, {
    langFilter,
    trackedOnly: tracked.showTrackedOnly ? trackedKeywords : null,
    search: searchFilter,
    sortBy,
    sortOrder,
    rankOpts,
  });

  return (
    <div className="space-y-6" dir="rtl">
      <GscDateRange value={dateFilter} onChange={setDateFilter} />

      <GscKpiCards totals={aggregatedData.totals} />

      <TrackedKeywordsCard
        tracked={tracked}
        matches={matches}
        seedCount={seedTrackedKeywords.length}
        rankOpts={rankOpts}
      />

      <GscQueriesCard
        rows={rows}
        rankOpts={rankOpts}
        counts={languageCounts(allQueries)}
        langFilter={langFilter}
        onLangFilter={setLangFilter}
        trackedFound={
          trackedKeywords.length > 0
            ? matches.filter((k) => k.found).length
            : null
        }
        showTrackedOnly={tracked.showTrackedOnly}
        onToggleTrackedOnly={tracked.toggleTrackedOnly}
        search={searchFilter}
        onSearch={setSearchFilter}
        sortBy={sortBy}
        sortOrder={sortOrder}
        onSort={handleSortColumn}
      />
    </div>
  );
}
