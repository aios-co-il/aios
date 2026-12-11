import { useEffect, useMemo, useState } from "react";

/** The keyword tabs. */
export type KeywordTab =
  "tracked" | "top10" | "3month" | "yearly" | "monthly" | "all" | "clusters";

/**
 * The open tab. Top 20 needs ranked rows: with none, the default moves to
 * "all" when there are keywords. The default sticks once data arrives,
 * until the user picks a tab.
 */
export function useKeywordTab(
  defaultTab: KeywordTab,
  top20Count: number,
  allCount: number,
): [string, (tab: string) => void] {
  const [activeTab, setActiveTab] = useState<string | null>(null);
  const resolvedDefaultTab = useMemo(() => {
    if (defaultTab !== "top10") {
      return defaultTab;
    }
    if (top20Count > 0) {
      return "top10";
    }
    if (allCount > 0) {
      return "all";
    }
    return "top10";
  }, [defaultTab, top20Count, allCount]);

  useEffect(() => {
    if (activeTab !== null) {
      return;
    }
    if (resolvedDefaultTab !== "top10") {
      setActiveTab(resolvedDefaultTab);
    }
  }, [activeTab, resolvedDefaultTab]);

  return [activeTab ?? resolvedDefaultTab, setActiveTab];
}
