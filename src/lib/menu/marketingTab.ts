import {
  AlertTriangle,
  Cpu,
  Mail,
  MessageSquare,
  Plug,
  Send,
  Share2,
  Table2,
} from "lucide-react";
import type { MenuTab } from "./menuTypes";

/** The marketing tab: workshop, analytics, communication and integrations. */
export const MARKETING_TAB: MenuTab = {
  id: "marketing",
  label: "שיווק",
  icon: Share2,
  sections: [
    {
      label: "הסדנה של כרמן",
      items: [
        {
          key: "marketing",
          label: "הסדנה של כרמן",
          route: "/workshop",
          icon: Share2,
          permission: "social_media",
        },
        {
          key: "campaign-alerts",
          label: "התראות קמפיינים",
          route: "/campaign-alerts",
          icon: AlertTriangle,
        },
        {
          key: "recordings",
          label: "הקלטות",
          route: "/recordings",
          icon: Cpu,
        },
      ],
    },
    {
      label: "אנליטיקס",
      items: [
        {
          key: "dynamic-tables",
          label: "דשבורדים ודוחות",
          route: "/dynamic-tables",
          icon: Table2,
        },
      ],
    },
    {
      label: "תקשורת",
      items: [
        { key: "broadcast", label: "דיוור", route: "/broadcast", icon: Send },
        { key: "gmail", label: "Gmail", route: "/gmail", icon: Mail },
      ],
    },
    {
      label: "אינטגרציות",
      items: [
        {
          key: "integrations",
          label: "אינטגרציות",
          route: "/integrations",
          icon: Plug,
        },
        {
          key: "chat-integrations",
          label: "אינטגרציות צ'אט",
          route: "/chat-integrations",
          icon: MessageSquare,
        },
      ],
    },
  ],
};
