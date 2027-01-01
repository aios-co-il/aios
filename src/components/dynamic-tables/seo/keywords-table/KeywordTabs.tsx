import { useMemo } from "react";
import {
  CalendarRange,
  Calendar,
  Target,
  TrendingUp,
  Trophy,
} from "lucide-react";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { ResponsiveTabsList } from "@/components/ui/responsive-tabs-list";
import { clusterKeywords } from "@/lib/seoKeywordClusters";
import { KeywordClustersPanel } from "./KeywordClustersPanel";
import { rowsWithChange } from "./keywordLists";
import { KeywordTable } from "./KeywordTable";
import { keywordTabItems } from "./keywordTabItems";
import type { KeywordMarkProps, SeoKeyword } from "./seoKeyword";
import { Top20Notice } from "./Top20Notice";

/** Props for {@link KeywordTabs}. */
export interface KeywordTabsProps {
  tab: string;
  onTabChange: (tab: string) => void;
  top20: Array<SeoKeyword>;
  trackedFiltered: Array<SeoKeyword>;
  allKeywords: Array<SeoKeyword>;
  dimmedSet: Set<string>;
  markProps: KeywordMarkProps;
  show3Month: boolean;
  showYearly: boolean;
  showGsc: boolean;
  /** Auto-filtered rows hidden from every list, or shown for review. */
  irrelevantCount: number;
  applyRelevanceFilter: boolean;
  showTop20Notice: boolean;
  onReview: () => void;
}

/** The keyword views: Top 20, tracked, all, change periods and clusters. */
export function KeywordTabs({
  tab,
  onTabChange,
  top20,
  trackedFiltered,
  allKeywords,
  dimmedSet,
  markProps,
  show3Month,
  showYearly,
  showGsc,
  irrelevantCount,
  applyRelevanceFilter,
  showTop20Notice,
  onReview,
}: KeywordTabsProps) {
  const keywordClusters = useMemo(
    () => clusterKeywords(allKeywords),
    [allKeywords],
  );
  const items = useMemo(
    () =>
      keywordTabItems({
        top20: top20.length,
        tracked: trackedFiltered.length,
        all: allKeywords.length,
        clusters: keywordClusters.filter((c) => c.key !== "אחר").length,
      }),
    [top20.length, trackedFiltered.length, allKeywords.length, keywordClusters],
  );
  const shared = { showGsc, dimmedSet, ...markProps };
  const full = { show3Month, showYearly, showPrevMonth: true, ...shared };
  const filteredNote =
    applyRelevanceFilter && irrelevantCount > 0
      ? ` · סוננו ${irrelevantCount} מכל הרשימות`
      : "";

  return (
    <Tabs value={tab} onValueChange={onTabChange} className="w-full">
      <ResponsiveTabsList
        items={items}
        value={tab}
        onValueChange={onTabChange}
        variant="underline"
        mobileLabel="בחר תצוגת ביטויים"
      />
      <TabsContent value="tracked" className="mt-0">
        <KeywordTable
          keywords={trackedFiltered}
          title={`ביטויים במעקב (${trackedFiltered.length})`}
          icon={<Target className="h-4 w-4 text-primary" />}
          {...full}
        />
      </TabsContent>
      <TabsContent value="top10" className="mt-0">
        {showTop20Notice && <Top20Notice onReview={onReview} />}
        <KeywordTable
          keywords={top20}
          title={`${top20.length} ביטויים ב-Top 20${filteredNote}`}
          icon={<Trophy className="h-4 w-4 text-primary" />}
          {...full}
        />
      </TabsContent>
      <TabsContent value="3month" className="mt-0">
        <KeywordTable
          keywords={rowsWithChange(allKeywords, "position_3month")}
          title="כל הביטויים — שינוי 3 חודשים"
          icon={<TrendingUp className="h-4 w-4 text-primary" />}
          show3Month
          {...shared}
        />
      </TabsContent>
      <TabsContent value="yearly" className="mt-0">
        <KeywordTable
          keywords={rowsWithChange(allKeywords, "position_yearly")}
          title="כל הביטויים — שינוי שנתי"
          icon={<CalendarRange className="h-4 w-4 text-primary" />}
          showYearly
          {...shared}
        />
      </TabsContent>
      <TabsContent value="monthly" className="mt-0">
        <KeywordTable
          keywords={rowsWithChange(allKeywords, "position_prev_month")}
          title="כל הביטויים — שינוי חודשי"
          icon={<Calendar className="h-4 w-4 text-primary" />}
          showPrevMonth
          {...shared}
        />
      </TabsContent>
      <TabsContent value="clusters" className="mt-0">
        <KeywordClustersPanel clusters={keywordClusters} {...full} />
      </TabsContent>
      <TabsContent value="all" className="mt-0">
        <KeywordTable
          keywords={[...allKeywords].sort(
            (a, b) => Number(a.position ?? 999) - Number(b.position ?? 999),
          )}
          title={`כל הביטויים (${allKeywords.length})`}
          icon={<span>📋</span>}
          {...full}
        />
      </TabsContent>
    </Tabs>
  );
}
