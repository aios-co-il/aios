import {
  BarChart3,
  Bot,
  Building,
  Building2,
  LayoutDashboard,
  ListTree,
  Menu,
  Palette,
  Settings,
  ShieldCheck,
  Sparkles,
  Truck,
  User,
  Users,
  Zap,
} from "lucide-react";
import type { MenuTab } from "./menuTypes";

/** The admin tab, shown in the header menu rather than the sidebar. */
export const ADMIN_TAB: MenuTab = {
  id: "admin",
  label: "ניהול",
  icon: Settings,
  sections: [
    {
      label: "ניהול",
      items: [
        {
          key: "dashboard",
          label: "דשבורד",
          route: "/dashboard",
          icon: LayoutDashboard,
        },
        {
          key: "tenants",
          label: "ניהול ארגונים",
          route: "/tenants",
          icon: Building,
        },
        {
          key: "agencies",
          label: "סוכנויות",
          route: "/agencies",
          icon: Building2,
        },
        { key: "users", label: "משתמשים", route: "/users", icon: Users },
        {
          key: "suppliers",
          label: "ספקים",
          route: "/suppliers",
          icon: Truck,
        },
      ],
    },
    {
      label: "כספים",
      items: [
        {
          key: "accounting-integrations",
          label: "הנהלת חשבונות",
          route: "/accounting-integrations",
          icon: BarChart3,
        },
      ],
    },
    {
      label: "אוטומציה ו-AI",
      items: [
        {
          key: "automations",
          label: "אוטומציות",
          route: "/automations",
          icon: Zap,
        },
        {
          key: "agents",
          label: "כרמן וסוכני AI",
          route: "/agents",
          icon: Bot,
        },
        {
          key: "visual-workspace",
          label: "Visual Workspace",
          route: "/visual-workspace",
          icon: Sparkles,
          permission: "agents",
        },
      ],
    },
    {
      label: "הגדרות",
      items: [
        {
          key: "my-profile",
          label: "אזור אישי",
          route: "/my-profile",
          icon: User,
        },
        {
          key: "branding",
          label: "התאמת מערכת",
          route: "/branding",
          icon: Palette,
        },
        {
          key: "menu-management",
          label: "ניהול תפריטים",
          route: "/menu-management",
          icon: Menu,
        },
        {
          key: "fields-management",
          label: "ניהול שדות",
          route: "/fields-management",
          icon: ListTree,
        },
        {
          key: "ai-support",
          label: "תמיכה טכנית AI",
          route: "/ai-support",
          icon: ShieldCheck,
        },
      ],
    },
  ],
};
