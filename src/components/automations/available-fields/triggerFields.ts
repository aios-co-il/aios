// The fields each trigger type hands to later steps, as {{key}} variables.

type Field = { key: string; label: string };

const LEAD_CREATED: Array<Field> = [
  { key: "contact_name", label: "שם איש קשר" },
  { key: "company_name", label: "שם חברה" },
  { key: "phone", label: "טלפון" },
  { key: "email", label: "אימייל" },
  { key: "source", label: "מקור" },
  { key: "notes", label: "הערות" },
  { key: "client_name", label: "שם הלקוח המקבל" },
  { key: "client_phone", label: "טלפון הלקוח המקבל" },
  { key: "client_email", label: "אימייל הלקוח המקבל" },
  { key: "form_qa_summary", label: "כל שאלות ותשובות הסינון" },
];

const INBOUND_WEBHOOK_TASK: Array<Field> = [
  { key: "title", label: "כותרת" },
  { key: "notes", label: "הערות / תיאור" },
  { key: "status", label: "סטטוס" },
  { key: "contact_name", label: "שם איש קשר" },
  { key: "phone", label: "טלפון" },
  { key: "email", label: "אימייל" },
  { key: "client_name", label: "שם לקוח" },
  { key: "client_phone", label: "טלפון לקוח" },
  { key: "external_id", label: "מזהה חיצוני" },
];

const FACEBOOK_LEAD_FORM: Array<Field> = [
  { key: "contact_name", label: "שם הליד" },
  { key: "company_name", label: "שם חברה" },
  { key: "phone", label: "טלפון הליד" },
  { key: "email", label: "אימייל הליד" },
  { key: "client_name", label: "שם הלקוח המקבל" },
  { key: "client_phone", label: "טלפון הלקוח המקבל" },
  { key: "client_email", label: "אימייל הלקוח המקבל" },
  { key: "form_qa_summary", label: "כל שאלות ותשובות הסינון" },
];

const LEAD_STATUS_CHANGED: Array<Field> = [
  { key: "contact_name", label: "שם איש קשר" },
  { key: "company_name", label: "שם חברה" },
  { key: "phone", label: "טלפון" },
  { key: "email", label: "אימייל" },
  { key: "old_status", label: "סטטוס קודם" },
  { key: "new_status", label: "סטטוס חדש" },
];

const CLIENT_CREATED: Array<Field> = [
  { key: "name", label: "שם לקוח" },
  { key: "contact_name", label: "שם איש קשר" },
  { key: "phone", label: "טלפון" },
  { key: "email", label: "אימייל" },
];

const TASK_ASSIGNED: Array<Field> = [
  { key: "title", label: "כותרת משימה" },
  { key: "assignee_name", label: "שם מבצע" },
];

const MEETING_CREATED: Array<Field> = [
  { key: "title", label: "כותרת פגישה" },
  { key: "date", label: "תאריך" },
];

const MANUAL_COMMAND: Array<Field> = [
  { key: "command_text", label: "טקסט הפקודה" },
  { key: "user_name", label: "שם המשתמש" },
];

const WHATSAPP_MESSAGE_RECEIVED: Array<Field> = [
  { key: "sender_name", label: "שם השולח" },
  { key: "sender_phone", label: "טלפון השולח" },
  { key: "message_text", label: "תוכן ההודעה" },
  { key: "group_id", label: "מזהה קבוצה" },
  { key: "group_name", label: "שם הקבוצה" },
  { key: "group_invite_link", label: "קישור הזמנה לקבוצה" },
  { key: "group_chat_id", label: "מזהה צ'אט קבוצה (WhatsApp)" },
  { key: "contact_type", label: "סוג איש קשר (client/lead/group)" },
  { key: "contact_id", label: "מזהה איש קשר" },
  { key: "contact_name", label: "שם איש קשר" },
  { key: "connection_user_id", label: "מזהה חיבור" },
];

const INTEGRATION_DISCONNECTED: Array<Field> = [
  { key: "provider", label: "ספק (קוד)" },
  { key: "provider_label", label: "שם הספק (עברית)" },
  { key: "reason", label: "סיבה (קוד)" },
  { key: "reason_he", label: "סיבה (עברית)" },
  { key: "account_id", label: "מזהה חשבון" },
  { key: "account_name", label: "שם חשבון" },
  { key: "client_name", label: "שם לקוח" },
  { key: "client_id", label: "מזהה לקוח" },
  { key: "tenant_name", label: "שם ארגון" },
  { key: "account_link", label: "קישור לחשבון בספק" },
  { key: "internal_link", label: "קישור פנימי (אינטגרציות)" },
  { key: "occurred_at", label: "מועד התרחשות" },
];

/** The fields of a trigger type this list does not name. */
export const DEFAULT_FIELDS: Array<Field> = [
  { key: "contact_name", label: "שם איש קשר" },
  { key: "phone", label: "טלפון" },
  { key: "email", label: "אימייל" },
];

/** The fields by trigger type. */
export const TRIGGER_FIELDS: Record<string, Array<Field>> = {
  lead_created: LEAD_CREATED,
  inbound_webhook_task: INBOUND_WEBHOOK_TASK,
  facebook_lead_form: FACEBOOK_LEAD_FORM,
  inbound_webhook_lead: FACEBOOK_LEAD_FORM,
  lead_status_changed: LEAD_STATUS_CHANGED,
  client_created: CLIENT_CREATED,
  client_status_changed: CLIENT_CREATED,
  task_assigned: TASK_ASSIGNED,
  task_status_changed: TASK_ASSIGNED,
  task_overdue: TASK_ASSIGNED,
  meeting_created: MEETING_CREATED,
  manual_command: MANUAL_COMMAND,
  whatsapp_message_received: WHATSAPP_MESSAGE_RECEIVED,
  integration_disconnected: INTEGRATION_DISCONNECTED,
  integration_reconnected: INTEGRATION_DISCONNECTED,
  ad_account_blocked: INTEGRATION_DISCONNECTED,
};
