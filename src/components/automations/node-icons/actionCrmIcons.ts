/** Icons for CRM and system actions (mailing and lead actions come from their registries). */
import {
  UserPlus,
  CheckSquare,
  RefreshCw,
  Globe,
  MessageSquarePlus,
  Bot,
  FileText,
} from "lucide-react";
import { CarmenIcon } from "./chatBrandIcons";
import { LEAD_NODE_ICONS, MAILING_NODE_ICONS } from "./registryActionIcons";
import type { NodeIconConfig } from "./types";

export const ACTION_CRM_ICONS: Record<string, NodeIconConfig> = {
  // ── Actions: CRM ─────────────────────────────────────────────────────────
  create_task: {
    icon: CheckSquare,
    color: "#2563eb",
    bgColor: "rgba(37,99,235,0.12)",
    borderColor: "rgba(37,99,235,0.35)",
    category: "action_crm",
  },
  send_signature: {
    icon: FileText,
    color: "#0d9488",
    bgColor: "rgba(13,148,136,0.12)",
    borderColor: "rgba(13,148,136,0.35)",
    category: "action_crm",
  },
  ...MAILING_NODE_ICONS,
  ...LEAD_NODE_ICONS,
  add_lead_update: {
    icon: MessageSquarePlus,
    color: "#16a34a",
    bgColor: "rgba(22,163,74,0.12)",
    borderColor: "rgba(22,163,74,0.35)",
    category: "action_crm",
  },
  add_client_update: {
    icon: MessageSquarePlus,
    color: "#2563eb",
    bgColor: "rgba(37,99,235,0.12)",
    borderColor: "rgba(37,99,235,0.35)",
    category: "action_crm",
  },
  create_manychat_subscriber: {
    icon: UserPlus,
    color: "#ca8a04",
    bgColor: "rgba(202,138,4,0.12)",
    borderColor: "rgba(202,138,4,0.35)",
    category: "action_crm",
  },
  update_status: {
    icon: RefreshCw,
    color: "#2563eb",
    bgColor: "rgba(37,99,235,0.12)",
    borderColor: "rgba(37,99,235,0.35)",
    category: "action_crm",
  },
  create_lead: {
    icon: UserPlus,
    color: "#16a34a",
    bgColor: "rgba(22,163,74,0.12)",
    borderColor: "rgba(22,163,74,0.35)",
    category: "action_crm",
  },

  // ── Actions: System ──────────────────────────────────────────────────────
  webhook: {
    icon: Globe,
    color: "#64748b",
    bgColor: "rgba(100,116,139,0.12)",
    borderColor: "rgba(100,116,139,0.35)",
    category: "action_system",
  },
  agent: {
    icon: Bot,
    color: "#ea580c",
    bgColor: "rgba(234,88,12,0.12)",
    borderColor: "rgba(234,88,12,0.35)",
    BrandIcon: CarmenIcon,
    category: "action_system",
  },
};
