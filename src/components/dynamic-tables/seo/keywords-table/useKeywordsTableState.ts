import { useEffect, useState } from "react";
import { useSeoKeywordRelevance } from "@/hooks/useSeoKeywordRelevance";
import type { LangFilter } from "./keywordLang";
import type { SeoKeyword } from "./seoKeyword";
import { useKeywordMarks } from "./useKeywordMarks";
import { useKeywordTab, type KeywordTab } from "./useKeywordTab";
import { useMergedKeywords } from "./useMergedKeywords";
import { useVisibleKeywords } from "./useVisibleKeywords";

/** The props of the keyword card that its state reads. */
export interface KeywordsTableStateInput {
  keywords: Array<SeoKeyword>;
  trackedKeywords: Array<SeoKeyword>;
  gscOnlyKeywords: Array<SeoKeyword>;
  defaultTab: KeywordTab;
  relevancePersistKey?: string;
  initialForceRelevant?: Array<string>;
  initialForceIrrelevant?: Array<string>;
  relevanceReadOnly: boolean;
  initialLangFilter?: LangFilter;
  onMarkRelevant?: (keyword: string) => void;
}

/**
 * The keyword card's state: language and relevance filters, the review
 * dialog, the merged and visible keywords, the tab and the mark actions.
 */
export function useKeywordsTableState({
  keywords,
  trackedKeywords,
  gscOnlyKeywords,
  defaultTab,
  relevancePersistKey,
  initialForceRelevant,
  initialForceIrrelevant,
  relevanceReadOnly,
  initialLangFilter,
  onMarkRelevant,
}: KeywordsTableStateInput) {
  const [langFilter, setLangFilterState] = useState<LangFilter>(
    initialLangFilter ?? "all",
  );
  const [filterIrrelevant, setFilterIrrelevant] = useState(true);
  const [reviewOpen, setReviewOpen] = useState(false);
  const relevance = useSeoKeywordRelevance(relevancePersistKey, {
    initialForceRelevant,
    initialForceIrrelevant,
    readOnly: relevanceReadOnly,
  });
  const { forceRelevant, forceIrrelevant, readOnly } = relevance;

  useEffect(() => {
    if (initialLangFilter && initialLangFilter !== langFilter) {
      setLangFilterState(initialLangFilter);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialLangFilter]);

  const merged = useMergedKeywords({
    keywords,
    trackedKeywords,
    gscOnlyKeywords,
    langFilter,
    forceRelevant,
    forceIrrelevant,
  });
  const { effectiveTracked, irrelevantKeywords } = merged;
  const applyRelevanceFilter = readOnly ? true : filterIrrelevant;
  const visible = useVisibleKeywords({
    ...merged,
    forceIrrelevant,
    langFilter,
    applyRelevanceFilter,
  });
  const [tab, setTab] = useKeywordTab(
    defaultTab,
    visible.top20.length,
    visible.allKeywords.length,
  );

  const { handleMarkRelevant, handleMarkIrrelevant, markProps } =
    useKeywordMarks(relevance, onMarkRelevant);

  // Manual marks filter even with an empty tracked list; auto-filter needs tracked terms.
  const canFilter = effectiveTracked.length > 0 || forceIrrelevant.length > 0;
  /** Opens the dialog of filtered phrases. */
  function openReview() {
    setReviewOpen(true);
  }

  return {
    langFilter,
    setLangFilterState,
    setFilterIrrelevant,
    reviewOpen,
    setReviewOpen,
    readOnly,
    forceIrrelevant,
    merged,
    effectiveTracked,
    irrelevantKeywords,
    applyRelevanceFilter,
    visible,
    tab,
    setTab,
    handleMarkRelevant,
    handleMarkIrrelevant,
    markProps,
    canFilter,
    openReview,
  };
}
