import { LEAD_ACTION_OPTIONS } from "./leadActions";
import { MAILING_ACTION_OPTIONS } from "./mailingActions";

// Trigger options organized by category for the Flow Builder
export const TRIGGER_CATEGORIES = [
  {
    label: "👤 לידים",
    options: [
      { value: "lead_created", label: "ליד נוצר" },
      { value: "lead_updated", label: "ליד עודכן" },
      { value: "lead_status_changed", label: "סטאטוס ליד השתנה" },
      { value: "lead_note_added", label: "הערה נוספה לליד" },
      { value: "lead_inactive_days", label: "ליד לא פעיל X ימים" },
    ],
  },
  {
    label: "🏢 לקוחות",
    options: [
      { value: "client_created", label: "לקוח נוצר" },
      { value: "client_status_changed", label: "סטאטוס לקוח השתנה" },
      { value: "client_note_added", label: "הערה נוספה ללקוח" },
    ],
  },
  {
    label: "✅ משימות",
    options: [
      { value: "task_created", label: "משימה נוצרה" },
      { value: "task_status_changed", label: "סטאטוס משימה השתנה" },
      { value: "task_completed", label: "משימה הושלמה" },
      { value: "task_assigned", label: "משימה שוייכה" },
      { value: "task_collaborator_added", label: "קמפיינר נוסף למשימה" },
      { value: "task_update_added", label: "עדכון נוסף למשימה" },
      { value: "task_overdue", label: "משימה באיחור" },
    ],
  },
  {
    label: "📅 פגישות",
    options: [
      { value: "meeting_created", label: "פגישה נוצרה" },
      { value: "meeting_updated", label: "פגישה עודכנה" },
      { value: "meeting_cancelled", label: "פגישה בוטלה" },
    ],
  },
  {
    label: "💬 הודעות",
    options: [
      {
        value: "whatsapp_message_received",
        label: "הודעת WhatsApp נכנסת (Green API)",
      },
      { value: "carmen_whatsapp_session", label: "שיחת כרמן ב-WhatsApp" },
      { value: "telegram_message_received", label: "הודעת טלגרם נכנסת" },
      { value: "email_received", label: "אימייל נכנס(Gmail)" },
    ],
  },
  {
    label: "📈 Google Workspace",
    options: [
      { value: "google_sheet_new_row", label: "שורה חדשה ב-Google Sheets" },
      {
        value: "google_sheet_row_updated",
        label: "שורה עודכנה ב-Google Sheets",
      },
      {
        value: "google_calendar_event_created",
        label: "אירוע חדש ב-Google Calendar",
      },
      { value: "google_form_submitted", label: "טופס Google Forms נשלח" },
    ],
  },
  {
    label: "⏰ לוח זמנים",
    options: [
      { value: "scheduled_daily", label: "טריגר יומי בשעה קבועה" },
      { value: "scheduled_weekly", label: "טריגר שבועי" },
      { value: "scheduled_monthly", label: "טריגר חודשי" },
    ],
  },
  {
    label: "🔗 אינטגרציות",
    options: [
      {
        value: "inbound_webhook_task",
        label: "Webhook נכנס (ספציפי לאוטומציה)",
      },
      { value: "inbound_webhook_lead", label: "Webhook ליד (ללא יצירה ב-CRM)" },
      { value: "facebook_lead_form", label: "טופס ליד פייסבוק" },
      { value: "instagram_message", label: "הודעת אינסטגרם" },
      { value: "typeform_submitted", label: "Typeform נשלח" },
      { value: "stripe_payment", label: "תשלום Stripe" },
      {
        value: "integration_disconnected",
        label: "⚠️ חיבור התנתק / דורש חיבור מחדש",
      },
      {
        value: "ad_account_blocked",
        label: "🚫 חשבון מודעות נחסם (אשראי / מדיניות)",
      },
    ],
  },
  {
    label: "💬 צ'אט ופקודות",
    options: [{ value: "manual_command", label: "פקודה ידנית (צ'אט)" }],
  },
];

// Flat list for backward compat
export const TRIGGER_OPTIONS = TRIGGER_CATEGORIES.flatMap((c) => c.options);

export const ACTION_OPTIONS = [
  { value: "send_whatsapp", label: "שלח WhatsApp (ManyChat)" },
  { value: "send_greenapi_message", label: "שלח WhatsApp (Green API / Manus)" },
  { value: "send_meta_whatsapp_message", label: "שלח WhatsApp (Meta הרשמי)" },
  { value: "send_manus_message", label: "שלח WhatsApp (Manus - legacy)" },
  { value: "send_telegram", label: "שלח הודעת Telegram" },
  { value: "create_task", label: "צור משימה" },
  { value: "add_lead_update", label: "הוסף עדכון לליד" },
  { value: "add_client_update", label: "הוסף עדכון ללקוח" },
  { value: "create_manychat_subscriber", label: "צור subscriber ב-ManyChat" },
  { value: "update_status", label: "שנה סטטוס או שלב במשפך" },
  ...LEAD_ACTION_OPTIONS,
  { value: "webhook", label: "Webhook" },
  { value: "email", label: "אימייל" },
  { value: "send_signature", label: "שלח הסכם (חתימה דיגיטלית)" },
  ...MAILING_ACTION_OPTIONS,
  { value: "notification", label: "התראה" },
  { value: "run_manus_task", label: "🤖 הרץ משימת Manus (ברקע)" },
  { value: "send_manus_direct", label: "💬 שלח הודעה ישירה ל-Manus" },
];

export const LEAD_SOURCE_OPTIONS = [
  { value: "any", label: "ליד חדש בארגון (כל מקור)" },
  { value: "facebook_form", label: "ליד מטופס ליד (Facebook)" },
];
