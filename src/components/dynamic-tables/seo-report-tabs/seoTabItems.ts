import type { ResponsiveTabItem } from "@/components/ui/responsive-tabs-list";
import { BarChart3, FileText, Phone, Search, TrendingUp } from "lucide-react";

/** The report tabs: SEO, then Search Console and Analytics when connected. */
export function buildSeoTabItems(
  hasGsc: boolean,
  hasGa: boolean,
): Array<ResponsiveTabItem> {
  const items: Array<ResponsiveTabItem> = [
    { value: "seo", label: "SEO", icon: TrendingUp },
  ];
  if (hasGsc) {
    items.push({ value: "gsc", label: "Search Console", icon: Search });
  }
  if (hasGa) {
    items.push({ value: "ga", label: "Analytics", icon: BarChart3 });
  }
  items.push(
    { value: "maskyoo", label: "שיחות מסקיו", icon: Phone },
    { value: "monthly-work", label: "עבודה חודשית", icon: FileText },
  );
  return items;
}
