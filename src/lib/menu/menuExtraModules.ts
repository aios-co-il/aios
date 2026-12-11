import {
  BarChart3,
  Bot,
  CheckSquare,
  DollarSign,
  FileText,
  Home,
  Settings,
  Target,
} from "lucide-react";
import type { MenuModule } from "./menuTypes";

/** Routes that exist in App.tsx but are sub-pages / settings of another module.
 *  Drawn in workspace as connected to their parent via a secondary line.
 */
export const SUB_MODULES: Array<MenuModule & { parentKey: string }> = [
  {
    key: "gmail-settings",
    parentKey: "gmail",
    label: "הגדרות Gmail",
    route: "/gmail-settings",
    icon: Settings,
  },
  {
    key: "agent-tasks",
    parentKey: "agents",
    label: "משימות סוכן",
    route: "/agent-tasks",
    icon: CheckSquare,
  },
  {
    key: "manus-tasks",
    parentKey: "agents",
    label: "Manus Tasks",
    route: "/manus-tasks",
    icon: CheckSquare,
  },
  {
    key: "github-agent",
    parentKey: "agents",
    label: "GitHub Agent",
    route: "/github-agent",
    icon: Bot,
  },
  {
    key: "rank-tracking",
    parentKey: "marketing",
    label: "מעקב מיקומים",
    route: "/rank-tracking",
    icon: Target,
  },
  {
    key: "site-analytics",
    parentKey: "dynamic-tables",
    label: "אנליטיקס אתרים",
    route: "/site-analytics",
    icon: BarChart3,
  },
  {
    key: "accounting-settings",
    parentKey: "accounting-integrations",
    label: "הגדרות הנה״ח",
    route: "/accounting-settings",
    icon: Settings,
  },
];

/** Routes that exist in App.tsx but have no clear path from the sidebar.
 *  Surfaced under "אין דרך ישירה" in the visual workspace.
 */
export const ORPHAN_MODULES: Array<MenuModule> = [
  { key: "home", label: "בית", route: "/home", icon: Home },
  {
    key: "landing-page-submissions",
    label: "פניות מדפי נחיתה",
    route: "/landing-page-submissions",
    icon: FileText,
  },
  { key: "finance", label: "כספים", route: "/finance", icon: DollarSign },
];
