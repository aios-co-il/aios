import {
  CheckSquare,
  ClipboardList,
  Clock,
  LayoutDashboard,
  Megaphone,
  MessageSquare,
  MessagesSquare,
  Users,
} from "lucide-react";
import type { MenuTab } from "./menuTypes";

/** The daily-work tab: clients, team and communication. */
export const DAILY_TAB: MenuTab = {
  id: "daily",
  label: "ניהול שוטף",
  icon: ClipboardList,
  sections: [
    {
      label: "לקוחות",
      items: [
        { key: "clients", label: "לקוחות", route: "/clients", icon: Users },
        {
          key: "dmm-dashboard",
          label: "דשבורד בדיקת דופק",
          route: "/dmm-dashboard",
          icon: LayoutDashboard,
          permission: "crm_dashboard",
        },

        { key: "tasks", label: "משימות", route: "/tasks", icon: CheckSquare },
        {
          key: "time-tracking",
          label: "מעקב זמני עבודה",
          route: "/time-tracking",
          icon: Clock,
        },
      ],
    },
    {
      label: "צוות",
      items: [
        {
          key: "campaigners",
          label: "קמפיינרים",
          route: "/campaigners",
          icon: Megaphone,
        },
      ],
    },
    {
      label: "תקשורת",
      items: [
        { key: "chat", label: "צ'אט", route: "/chat", icon: MessageSquare },
        {
          key: "team-chat",
          label: "צ'אט צוות",
          route: "/team-chat",
          icon: MessagesSquare,
        },
        {
          key: "wa-gateway",
          label: "שער ווטסאפ",
          route: "/wa-gateway",
          icon: MessageSquare,
          permission: "chat_integrations",
        },
      ],
    },
  ],
};
