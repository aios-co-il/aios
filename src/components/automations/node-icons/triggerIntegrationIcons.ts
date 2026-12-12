/** Icons for schedule, integration and chat triggers. */
import {
  Clock,
  CalendarClock,
  Calendar,
  UserPlus,
  CreditCard,
  Unplug,
  ShieldAlert,
  Terminal,
  Webhook,
  MessageSquare,
} from "lucide-react";
import { FacebookIcon, InstagramIcon, StripeIcon } from "./chatBrandIcons";
import type { NodeIconConfig } from "./types";

export const TRIGGER_INTEGRATION_ICONS: Record<string, NodeIconConfig> = {
  // ── Triggers: Schedule ───────────────────────────────────────────────────
  scheduled_daily: {
    icon: Clock,
    color: "#ea580c",
    bgColor: "rgba(234,88,12,0.12)",
    borderColor: "rgba(234,88,12,0.35)",
    category: "trigger_schedule",
  },
  scheduled_weekly: {
    icon: CalendarClock,
    color: "#ea580c",
    bgColor: "rgba(234,88,12,0.12)",
    borderColor: "rgba(234,88,12,0.35)",
    category: "trigger_schedule",
  },
  scheduled_monthly: {
    icon: Calendar,
    color: "#ea580c",
    bgColor: "rgba(234,88,12,0.12)",
    borderColor: "rgba(234,88,12,0.35)",
    category: "trigger_schedule",
  },
  // ── Triggers: Integrations ───────────────────────────────────────────────
  facebook_lead_form: {
    icon: UserPlus,
    color: "#1877F2",
    bgColor: "rgba(24,119,242,0.12)",
    borderColor: "rgba(24,119,242,0.35)",
    BrandIcon: FacebookIcon,
    category: "trigger_integration",
  },
  instagram_message: {
    icon: MessageSquare,
    color: "#d6249f",
    bgColor: "rgba(214,36,159,0.12)",
    borderColor: "rgba(214,36,159,0.35)",
    BrandIcon: InstagramIcon,
    category: "trigger_integration",
  },
  inbound_webhook_task: {
    icon: Webhook,
    color: "#64748b",
    bgColor: "rgba(100,116,139,0.12)",
    borderColor: "rgba(100,116,139,0.35)",
    category: "trigger_integration",
  },
  inbound_webhook_lead: {
    icon: Webhook,
    color: "#64748b",
    bgColor: "rgba(100,116,139,0.12)",
    borderColor: "rgba(100,116,139,0.35)",
    category: "trigger_integration",
  },
  stripe_payment: {
    icon: CreditCard,
    color: "#635BFF",
    bgColor: "rgba(99,91,255,0.12)",
    borderColor: "rgba(99,91,255,0.35)",
    BrandIcon: StripeIcon,
    category: "trigger_integration",
  },
  integration_disconnected: {
    icon: Unplug,
    color: "#dc2626",
    bgColor: "rgba(220,38,38,0.12)",
    borderColor: "rgba(220,38,38,0.35)",
    category: "trigger_integration",
  },
  ad_account_blocked: {
    icon: ShieldAlert,
    color: "#dc2626",
    bgColor: "rgba(220,38,38,0.12)",
    borderColor: "rgba(220,38,38,0.35)",
    BrandIcon: FacebookIcon,
    category: "trigger_integration",
  },
  account_stopped_spending: {
    icon: ShieldAlert,
    color: "#dc2626",
    bgColor: "rgba(220,38,38,0.12)",
    borderColor: "rgba(220,38,38,0.35)",
    BrandIcon: FacebookIcon,
    category: "trigger_integration",
  },
  ad_account_billing_issue: {
    icon: CreditCard,
    color: "#dc2626",
    bgColor: "rgba(220,38,38,0.12)",
    borderColor: "rgba(220,38,38,0.35)",
    BrandIcon: FacebookIcon,
    category: "trigger_integration",
  },

  // ── Triggers: Chat ───────────────────────────────────────────────────────
  manual_command: {
    icon: Terminal,
    color: "#64748b",
    bgColor: "rgba(100,116,139,0.12)",
    borderColor: "rgba(100,116,139,0.35)",
    category: "trigger_chat",
  },
};
