import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { GscKeywordData } from "../seo/GscIntegration";
import { buildSeoTabItems } from "./seoTabItems";

/**
 * The active report tab (moved back to the first tab when its tab goes away)
 * and the Search Console top-20 rows the SEO tab shows as extra rows.
 */
export function useSeoTabs(hasGsc: boolean, hasGa: boolean) {
  const [activeTab, setActiveTab] = useState("seo");
  const [gscTop20Rows, setGscTop20Rows] = useState<Array<GscKeywordData>>([]);
  const gscTop20Sig = useRef("");
  const handleTop20Queries = useCallback((rows: Array<GscKeywordData>) => {
    const sig = rows.map((row) => `${row.keyword}\t${row.position}`).join("\n");
    if (gscTop20Sig.current === sig) {
      return;
    }
    gscTop20Sig.current = sig;
    setGscTop20Rows(rows);
  }, []);

  const tabItems = useMemo(
    () => buildSeoTabItems(hasGsc, hasGa),
    [hasGsc, hasGa],
  );

  useEffect(() => {
    if (!tabItems.some((item) => item.value === activeTab)) {
      setActiveTab(tabItems[0]?.value || "seo");
    }
  }, [activeTab, tabItems]);

  return {
    activeTab,
    setActiveTab,
    tabItems,
    gscTop20Rows,
    handleTop20Queries,
  };
}
