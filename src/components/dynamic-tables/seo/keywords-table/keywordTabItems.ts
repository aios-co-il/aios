import type { ResponsiveTabItem } from "@/components/ui/responsive-tabs-list";

/** The tab labels with their row counts; the catch-all "אחר" cluster is not counted. */
export function keywordTabItems(counts: {
  top20: number;
  tracked: number;
  all: number;
  clusters: number;
}): Array<ResponsiveTabItem> {
  return [
    { value: "top10", label: `🏆 Top 20 מקודמים (${counts.top20})` },
    { value: "tracked", label: `🎯 ביטויים במעקב (${counts.tracked})` },
    { value: "all", label: `📋 כל הביטויים (${counts.all})` },
    { value: "3month", label: "📈 שינוי 3 חודשים" },
    { value: "yearly", label: "📅 שינוי שנתי" },
    { value: "monthly", label: "📅 שינוי חודשי" },
    { value: "clusters", label: `🧩 אשכולות (${counts.clusters})` },
  ];
}
