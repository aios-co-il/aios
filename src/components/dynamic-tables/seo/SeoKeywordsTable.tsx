import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { IrrelevantReviewDialog } from "./keywords-table/IrrelevantReviewDialog";
import type { LangFilter } from "./keywords-table/keywordLang";
import { KeywordsToolbar } from "./keywords-table/KeywordsToolbar";
import { KeywordTabs } from "./keywords-table/KeywordTabs";
import type { SeoKeyword } from "./keywords-table/seoKeyword";
import type { KeywordTab } from "./keywords-table/useKeywordTab";
import { useKeywordsTableState } from "./keywords-table/useKeywordsTableState";

interface SeoKeywordsTableProps {
  keywords: Array<SeoKeyword>;
  trackedKeywords?: Array<SeoKeyword>;
  gscOnlyKeywords?: Array<SeoKeyword>;
  hasGscData?: boolean;
  show3Month?: boolean;
  showYearly?: boolean;
  /** Default tab. Top 20 is the primary SEO landing view (legacy value name kept for compatibility). */
  defaultTab?: KeywordTab;
  /** Persistence key for relevance overrides (usually clientId UUID). */
  relevancePersistKey?: string;
  /** Server-provided overrides (public share links). */
  initialForceRelevant?: Array<string>;
  initialForceIrrelevant?: Array<string>;
  /** Hide mark actions and skip writes (anonymous share viewers). */
  relevanceReadOnly?: boolean;
  initialLangFilter?: LangFilter;
  onLangFilterChange?: (lang: LangFilter) => void;
  /** Called when the user marks a keyword as relevant / worth tracking. */
  onMarkRelevant?: (keyword: string) => void;
}

/**
 * The SEO keyword card: tracked, organic and GSC-only phrases merged, filtered
 * by language and relevance, in tabs. Share viewers (read-only) always see
 * irrelevant phrases filtered and cannot mark phrases.
 */
export function SeoKeywordsTable({
  keywords,
  trackedKeywords = [],
  gscOnlyKeywords = [],
  hasGscData = false,
  show3Month = false,
  showYearly = false,
  defaultTab = "top10",
  relevancePersistKey,
  initialForceRelevant,
  initialForceIrrelevant,
  relevanceReadOnly = false,
  initialLangFilter,
  onLangFilterChange,
  onMarkRelevant,
}: SeoKeywordsTableProps) {
  const {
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
  } = useKeywordsTableState({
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
  });

  return (
    <>
      <Card dir="rtl">
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center justify-between gap-3 flex-wrap">
            <span>ניתוח מילות מפתח</span>
            <KeywordsToolbar
              langFilter={langFilter}
              langCounts={merged.langCounts}
              onLangChange={(next) => {
                setLangFilterState(next);
                onLangFilterChange?.(next);
              }}
              canFilter={canFilter}
              readOnly={readOnly}
              active={applyRelevanceFilter}
              irrelevantCount={irrelevantKeywords.length}
              onToggle={() => setFilterIrrelevant((v) => !v)}
              onReview={openReview}
              manuallyHiddenCount={forceIrrelevant.length}
              trackedCount={effectiveTracked.length}
              organicCount={keywords.length}
              gscOnlyCount={gscOnlyKeywords.length}
            />
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <KeywordTabs
            tab={tab}
            onTabChange={setTab}
            top20={visible.top20}
            trackedFiltered={visible.trackedFiltered}
            allKeywords={visible.allKeywords}
            dimmedSet={visible.allDimmed}
            markProps={markProps}
            show3Month={show3Month}
            showYearly={showYearly}
            showGsc={hasGscData}
            irrelevantCount={irrelevantKeywords.length}
            applyRelevanceFilter={applyRelevanceFilter}
            showTop20Notice={
              !applyRelevanceFilter &&
              !readOnly &&
              irrelevantKeywords.length > 0
            }
            onReview={openReview}
          />
        </CardContent>
      </Card>
      <IrrelevantReviewDialog
        open={reviewOpen}
        onOpenChange={setReviewOpen}
        irrelevantKeywords={irrelevantKeywords}
        forceIrrelevantSet={visible.forceIrrelevantSet}
        onMarkRelevant={handleMarkRelevant}
        onMarkIrrelevant={handleMarkIrrelevant}
      />
    </>
  );
}
