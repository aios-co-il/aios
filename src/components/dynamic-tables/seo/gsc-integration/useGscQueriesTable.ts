import { useEffect, useMemo, useState } from "react";
import { useSeoKeywordRelevance } from "@/hooks/useSeoKeywordRelevance";
import { countGscLangs, filterAndSortGscRows } from "./gscQueryFilters";
import type { GscKeywordData, GscLangFilter } from "./gscTypes";

/** Inputs of the queries table. */
export interface GscQueriesTableProps {
  data: Array<GscKeywordData>;
  initialLangFilter?: GscLangFilter;
  onLangFilterChange?: (lang: GscLangFilter) => void;
  trackedKeywords?: Array<string>;
  trackedAhrefsPositions?: Record<string, number>;
  relevancePersistKey?: string;
}

/** Sort, language and search state of the queries table. */
export function useGscQueriesTable({
  data,
  initialLangFilter,
  onLangFilterChange,
  trackedKeywords = [],
  trackedAhrefsPositions,
  relevancePersistKey,
}: GscQueriesTableProps) {
  const { forceIrrelevant } = useSeoKeywordRelevance(relevancePersistKey);
  const rankOpts = useMemo(
    () => ({
      tracked: trackedKeywords,
      forceIrrelevant,
      ahrefsPositions: trackedAhrefsPositions,
    }),
    [trackedKeywords, forceIrrelevant, trackedAhrefsPositions],
  );
  const [sortBy, setSortBy] = useState<keyof GscKeywordData>("position");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
  const [searchFilter, setSearchFilter] = useState("");
  const [langFilter, setLangFilterState] = useState<GscLangFilter>(
    initialLangFilter ?? "all",
  );

  // Sync if the parent changes the saved value (e.g., after async DB load)
  useEffect(() => {
    if (initialLangFilter && initialLangFilter !== langFilter) {
      setLangFilterState(initialLangFilter);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialLangFilter]);

  function setLangFilter(next: GscLangFilter) {
    setLangFilterState(next);
    onLangFilterChange?.(next);
  }
  const langCounts = useMemo(() => countGscLangs(data), [data]);
  const sortedData = useMemo(
    () =>
      filterAndSortGscRows(
        data,
        { sortBy, sortOrder },
        langFilter,
        searchFilter,
        rankOpts,
      ),
    [data, sortBy, sortOrder, searchFilter, langFilter, rankOpts],
  );
  function handleSortColumn(col: keyof GscKeywordData) {
    if (sortBy === col) {
      setSortOrder((o) => (o === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(col);
      // position: ascending is best (lower = better); others: descending is best
      setSortOrder(col === "position" ? "asc" : "desc");
    }
  }
  return {
    rankOpts,
    sort: { sortBy, sortOrder },
    handleSortColumn,
    searchFilter,
    setSearchFilter,
    langFilter,
    setLangFilter,
    langCounts,
    sortedData,
  };
}
