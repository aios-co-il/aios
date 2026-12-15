import {
  Package,
  PenLine,
  Plug,
  Target,
  TrendingUp,
  UserCheck,
} from "lucide-react";
import type { MenuTab } from "./menuTypes";

/** The sales tab: pipeline, sales team and tools. */
export const SALES_TAB: MenuTab = {
  id: "sales",
  label: "מכירות",
  icon: TrendingUp,
  sections: [
    {
      label: "מכירות",
      items: [
        {
          key: "sales-dashboard",
          label: "דשבורד מכירות",
          route: "/sales-dashboard",
          icon: TrendingUp,
        },
        { key: "leads", label: "לידים", route: "/leads", icon: Target },
      ],
    },
    {
      label: "צוות מכירות",
      items: [
        {
          key: "sales-people",
          label: "אנשי מכירות",
          route: "/sales-people",
          icon: UserCheck,
        },
      ],
    },
    {
      label: "כלים",
      items: [
        {
          key: "products",
          label: "מוצרים ושירותים",
          route: "/products",
          icon: Package,
        },
        {
          key: "signatures",
          label: "חתימות",
          route: "/signatures",
          icon: PenLine,
        },
        {
          key: "lead-integrations",
          label: "אינטגרציות לידים",
          route: "/lead-integrations",
          icon: Plug,
        },
      ],
    },
  ],
};
