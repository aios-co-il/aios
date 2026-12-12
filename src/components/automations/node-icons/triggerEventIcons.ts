/** Icons for meeting, message and Google triggers. */
import {
  CheckSquare,
  RefreshCw,
  CalendarPlus,
  CalendarCog,
  CalendarX,
  Calendar,
  Mail,
  Bot,
  MessageSquare,
} from "lucide-react";
import { WhatsAppIcon, TelegramIcon, CarmenIcon } from "./chatBrandIcons";
import {
  GmailIcon,
  GoogleSheetsIcon,
  GoogleCalendarIcon,
  GoogleFormsIcon,
} from "./googleBrandIcons";
import type { NodeIconConfig } from "./types";

export const TRIGGER_EVENT_ICONS: Record<string, NodeIconConfig> = {
  // ── Triggers: Meetings ───────────────────────────────────────────────────
  meeting_created: {
    icon: CalendarPlus,
    color: "#2563eb",
    bgColor: "rgba(37,99,235,0.12)",
    borderColor: "rgba(37,99,235,0.35)",
    category: "trigger_meeting",
  },
  meeting_updated: {
    icon: CalendarCog,
    color: "#2563eb",
    bgColor: "rgba(37,99,235,0.12)",
    borderColor: "rgba(37,99,235,0.35)",
    category: "trigger_meeting",
  },
  meeting_cancelled: {
    icon: CalendarX,
    color: "#dc2626",
    bgColor: "rgba(220,38,38,0.12)",
    borderColor: "rgba(220,38,38,0.35)",
    category: "trigger_meeting",
  },
  meeting_day_after: {
    icon: Calendar,
    color: "#ca8a04",
    bgColor: "rgba(202,138,4,0.12)",
    borderColor: "rgba(202,138,4,0.35)",
    category: "trigger_meeting",
  },
  meeting_same_day: {
    icon: Calendar,
    color: "#ca8a04",
    bgColor: "rgba(202,138,4,0.12)",
    borderColor: "rgba(202,138,4,0.35)",
    category: "trigger_meeting",
  },

  // ── Triggers: Messages ───────────────────────────────────────────────────
  whatsapp_message_received: {
    icon: MessageSquare,
    color: "#16a34a",
    bgColor: "rgba(22,163,74,0.12)",
    borderColor: "rgba(22,163,74,0.35)",
    BrandIcon: WhatsAppIcon,
    category: "trigger_message",
  },
  carmen_whatsapp_session: {
    icon: Bot,
    color: "#7c3aed",
    bgColor: "rgba(124,58,237,0.12)",
    borderColor: "rgba(124,58,237,0.35)",
    BrandIcon: CarmenIcon,
    category: "trigger_message",
  },
  telegram_message_received: {
    icon: MessageSquare,
    color: "#2CA5E0",
    bgColor: "rgba(44,165,224,0.12)",
    borderColor: "rgba(44,165,224,0.35)",
    BrandIcon: TelegramIcon,
    category: "trigger_message",
  },
  email_received: {
    icon: Mail,
    color: "#dc2626",
    bgColor: "rgba(220,38,38,0.12)",
    borderColor: "rgba(220,38,38,0.35)",
    BrandIcon: GmailIcon,
    category: "trigger_message",
  },

  // ── Triggers: Google Workspace ───────────────────────────────────────────
  google_sheet_new_row: {
    icon: CheckSquare,
    color: "#0F9D58",
    bgColor: "rgba(15,157,88,0.12)",
    borderColor: "rgba(15,157,88,0.35)",
    BrandIcon: GoogleSheetsIcon,
    category: "trigger_google",
  },
  google_sheet_row_updated: {
    icon: RefreshCw,
    color: "#0F9D58",
    bgColor: "rgba(15,157,88,0.12)",
    borderColor: "rgba(15,157,88,0.35)",
    BrandIcon: GoogleSheetsIcon,
    category: "trigger_google",
  },
  google_calendar_event_created: {
    icon: CalendarPlus,
    color: "#4285F4",
    bgColor: "rgba(66,133,244,0.12)",
    borderColor: "rgba(66,133,244,0.35)",
    BrandIcon: GoogleCalendarIcon,
    category: "trigger_google",
  },
  google_form_submitted: {
    icon: CheckSquare,
    color: "#673AB7",
    bgColor: "rgba(103,58,183,0.12)",
    borderColor: "rgba(103,58,183,0.35)",
    BrandIcon: GoogleFormsIcon,
    category: "trigger_google",
  },
};
