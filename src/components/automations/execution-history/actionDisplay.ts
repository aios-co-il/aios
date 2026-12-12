import type { LucideIcon } from "lucide-react";
import {
  ArrowLeftRight,
  Bot,
  ClipboardList,
  FileText,
  MessageSquare,
  Send,
  UserPlus,
  Zap,
} from "lucide-react";
import { MAILING_ACTION_ICONS, MAILING_ACTION_LABELS } from "../mailingActions";
import { LEAD_ACTION_ICONS, LEAD_ACTION_LABELS } from "../leadActions";

export const ACTION_ICONS: Record<string, LucideIcon> = {
  agent: Bot,
  send_whatsapp: Send,
  send_greenapi_message: MessageSquare,
  send_meta_whatsapp_message: MessageSquare,
  send_manus_message: MessageSquare,
  send_greenapi_to_campaigner: MessageSquare,
  webhook: Zap,
  add_lead_update: ClipboardList,
  add_client_update: ClipboardList,
  create_task: ClipboardList,
  send_signature: FileText,
  ...MAILING_ACTION_ICONS,
  ...LEAD_ACTION_ICONS,
  create_lead: UserPlus,
  create_manychat_subscriber: UserPlus,
  update_status: ArrowLeftRight,
  carmen_whatsapp_session: Bot,
};

export const ACTION_LABELS: Record<string, string> = {
  agent: "סוכן AI",
  send_whatsapp: "שליחת WhatsApp",
  send_greenapi_message: "WhatsApp (Green API)",
  send_meta_whatsapp_message: "WhatsApp (Meta הרשמי)",
  send_manus_message: "WhatsApp (Manus)",
  send_greenapi_to_campaigner: "WhatsApp לקמפיינר",
  webhook: "Webhook",
  add_lead_update: "עדכון ליד",
  add_client_update: "עדכון לקוח",
  create_task: "יצירת משימה",
  send_signature: "שליחת הסכם (חתימה דיגיטלית)",
  ...MAILING_ACTION_LABELS,
  ...LEAD_ACTION_LABELS,
  create_lead: "יצירת ליד",
  create_manychat_subscriber: "יצירת מנוי ManyChat",
  update_status: "עדכון סטאטוס",
  carmen_whatsapp_session: "שיחת כרמן ב-WhatsApp",
};
