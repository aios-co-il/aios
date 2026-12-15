import { useMemo } from "react";
import { filterRelevantKeywords } from "@/lib/seoKeywordRelevance";
import { dedupeByKeyword } from "./dedupeKeywords";
import { countKeywordLangs, matchesLang, type LangFilter } from "./keywordLang";
import { buildLocalExtraTracked, mergeKeywordLists } from "./keywordLists";
import type { SeoKeyword } from "./seoKeyword";

/** Inputs for {@link useMergedKeywords}. */
export interface MergedKeywordsInput {
  keywords: Array<SeoKeyword>;
  trackedKeywords: Array<SeoKeyword>;
  gscOnlyKeywords: Array<SeoKeyword>;
  langFilter: LangFilter;
  forceRelevant: Array<string>;
  forceIrrelevant: Array<string>;
}

/**
 * The tracked list (with phrases marked relevant), every keyword merged and
 * filtered by language, and its split into relevant and irrelevant rows.
 */
export function useMergedKeywords({
  keywords,
  trackedKeywords,
  gscOnlyKeywords,
  langFilter,
  forceRelevant,
  forceIrrelevant,
}: MergedKeywordsInput) {
  const dedupedTrackedKeywords = useMemo(
    () => dedupeByKeyword(trackedKeywords),
    [trackedKeywords],
  );
  const localExtraTracked = useMemo(
    () =>
      buildLocalExtraTracked(forceRelevant, dedupedTrackedKeywords, [
        ...keywords,
        ...gscOnlyKeywords,
      ]),
    [forceRelevant, dedupedTrackedKeywords, keywords, gscOnlyKeywords],
  );
  const effectiveTracked = useMemo(
    () => [...dedupedTrackedKeywords, ...localExtraTracked],
    [dedupedTrackedKeywords, localExtraTracked],
  );
  const mergedKeywords = useMemo(
    () => mergeKeywordLists(effectiveTracked, keywords, gscOnlyKeywords),
    [keywords, effectiveTracked, gscOnlyKeywords],
  );
  const langCounts = useMemo(
    () => countKeywordLangs(mergedKeywords),
    [mergedKeywords],
  );
  const rawAllKeywords = useMemo(
    () =>
      mergedKeywords.filter((kw) =>
        matchesLang(String(kw.keyword || ""), langFilter),
      ),
    [mergedKeywords, langFilter],
  );
  const { relevant: relevantKeywords, irrelevant: irrelevantKeywords } =
    useMemo(
      () =>
        filterRelevantKeywords(rawAllKeywords, effectiveTracked, {
          enabled: true,
          forceRelevant,
          forceIrrelevant,
        }),
      [rawAllKeywords, effectiveTracked, forceRelevant, forceIrrelevant],
    );
  return {
    effectiveTracked,
    langCounts,
    rawAllKeywords,
    relevantKeywords,
    irrelevantKeywords,
  };
}
