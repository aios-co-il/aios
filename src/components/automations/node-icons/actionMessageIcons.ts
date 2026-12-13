/** Icons for message-sending actions. */
import { Mail, Bell, MessageSquare } from "lucide-react";
import { WhatsAppIcon, TelegramIcon } from "./chatBrandIcons";
import type { NodeIconConfig } from "./types";

export const ACTION_MESSAGE_ICONS: Record<string, NodeIconConfig> = {
  // ── Actions: Messages ────────────────────────────────────────────────────
  send_whatsapp: {
    icon: MessageSquare,
    color: "#16a34a",
    bgColor: "rgba(22,163,74,0.12)",
    borderColor: "rgba(22,163,74,0.35)",
    BrandIcon: WhatsAppIcon,
    category: "action_message",
  },
  send_greenapi_message: {
    icon: MessageSquare,
    color: "#16a34a",
    bgColor: "rgba(22,163,74,0.12)",
    borderColor: "rgba(22,163,74,0.35)",
    BrandIcon: WhatsAppIcon,
    category: "action_message",
  },
  send_meta_whatsapp_message: {
    icon: MessageSquare,
    color: "#059669",
    bgColor: "rgba(5,150,105,0.12)",
    borderColor: "rgba(5,150,105,0.35)",
    BrandIcon: WhatsAppIcon,
    category: "action_message",
  },
  send_manus_message: {
    icon: MessageSquare,
    color: "#16a34a",
    bgColor: "rgba(22,163,74,0.12)",
    borderColor: "rgba(22,163,74,0.35)",
    BrandIcon: WhatsAppIcon,
    category: "action_message",
  },
  send_greenapi_to_campaigner: {
    icon: MessageSquare,
    color: "#16a34a",
    bgColor: "rgba(22,163,74,0.12)",
    borderColor: "rgba(22,163,74,0.35)",
    BrandIcon: WhatsAppIcon,
    category: "action_message",
  },
  send_telegram: {
    icon: MessageSquare,
    color: "#2CA5E0",
    bgColor: "rgba(44,165,224,0.12)",
    borderColor: "rgba(44,165,224,0.35)",
    BrandIcon: TelegramIcon,
    category: "action_message",
  },
  email: {
    icon: Mail,
    color: "#2563eb",
    bgColor: "rgba(37,99,235,0.12)",
    borderColor: "rgba(37,99,235,0.35)",
    category: "action_message",
  },
  notification: {
    icon: Bell,
    color: "#ca8a04",
    bgColor: "rgba(202,138,4,0.12)",
    borderColor: "rgba(202,138,4,0.35)",
    category: "action_message",
  },
};
