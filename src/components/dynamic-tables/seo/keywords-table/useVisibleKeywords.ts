import { useMemo } from "react";
import { normalizeKeywordPhrase } from "@/lib/seoKeywordRelevance";
import { matchesLang, type LangFilter } from "./keywordLang";
import { keywordKey, rankTop20, sortByPosition } from "./keywordLists";
import type { SeoKeyword } from "./seoKeyword";

/** Inputs for {@link useVisibleKeywords}. */
export interface VisibleKeywordsInput {
  effectiveTracked: Array<SeoKeyword>;
  rawAllKeywords: Array<SeoKeyword>;
  relevantKeywords: Array<SeoKeyword>;
  irrelevantKeywords: Array<SeoKeyword>;
  forceIrrelevant: Array<string>;
  langFilter: LangFilter;
  applyRelevanceFilter: boolean;
}

/**
 * The lists each tab shows. Manual "not relevant" marks always hide a row;
 * auto-filtered rows hide only while the relevance filter is on, and are
 * dimmed when it is off.
 */
export function useVisibleKeywords({
  effectiveTracked,
  rawAllKeywords,
  relevantKeywords,
  irrelevantKeywords,
  forceIrrelevant,
  langFilter,
  applyRelevanceFilter,
}: VisibleKeywordsInput) {
  const forceIrrelevantSet = useMemo(
    () => new Set(forceIrrelevant.map((p) => normalizeKeywordPhrase(p))),
    [forceIrrelevant],
  );
  const allKeywords = useMemo(() => {
    if (applyRelevanceFilter) {
      return relevantKeywords;
    }
    return rawAllKeywords.filter((k) => !forceIrrelevantSet.has(keywordKey(k)));
  }, [
    applyRelevanceFilter,
    relevantKeywords,
    rawAllKeywords,
    forceIrrelevantSet,
  ]);
  const irrelevantSet = useMemo(
    () => new Set(irrelevantKeywords.map(keywordKey)),
    [irrelevantKeywords],
  );
  /** Whether a row stays after manual marks and, when on, the relevance filter. */
  function isShown(key: string): boolean {
    if (forceIrrelevantSet.has(key)) {
      return false;
    }
    return !applyRelevanceFilter || !irrelevantSet.has(key);
  }
  const trackedFiltered = useMemo(
    () =>
      sortByPosition(
        effectiveTracked.filter(
          (kw) =>
            matchesLang(String(kw.keyword || ""), langFilter) &&
            isShown(keywordKey(kw)),
        ),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- isShown reads only the listed sets and flag
    [
      effectiveTracked,
      langFilter,
      applyRelevanceFilter,
      irrelevantSet,
      forceIrrelevantSet,
    ],
  );
  const top20Raw = useMemo(() => rankTop20(rawAllKeywords), [rawAllKeywords]);
  const top20 = useMemo(
    () => top20Raw.filter((k) => isShown(keywordKey(k))),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- isShown reads only the listed sets and flag
    [applyRelevanceFilter, top20Raw, irrelevantSet, forceIrrelevantSet],
  );
  const allDimmed = useMemo(() => {
    const dimmed = new Set<string>();
    if (applyRelevanceFilter) {
      return dimmed;
    }
    for (const key of irrelevantSet) {
      if (!forceIrrelevantSet.has(key)) {
        dimmed.add(key);
      }
    }
    return dimmed;
  }, [applyRelevanceFilter, irrelevantSet, forceIrrelevantSet]);
  return { forceIrrelevantSet, allKeywords, trackedFiltered, top20, allDimmed };
}
