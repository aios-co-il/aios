// Available fields by trigger type
export function getAvailableFields(
  triggerType: string | undefined,
  triggerConfig?: Record<string, any>,
): Array<{ key: string; label: string }> {
  let fields: Array<{ key: string; label: string }> = [];
  switch (triggerType) {
    case "lead_created":
      fields = [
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
      break;
    case "inbound_webhook_task":
      fields = [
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
      break;
    case "facebook_lead_form":
    case "inbound_webhook_lead":
      fields = [
        { key: "contact_name", label: "שם הליד" },
        { key: "company_name", label: "שם חברה" },
        { key: "phone", label: "טלפון הליד" },
        { key: "email", label: "אימייל הליד" },
        { key: "client_name", label: "שם הלקוח המקבל" },
        { key: "client_phone", label: "טלפון הלקוח המקבל" },
        { key: "client_email", label: "אימייל הלקוח המקבל" },
        { key: "form_qa_summary", label: "כל שאלות ותשובות הסינון" },
      ];
      break;
    case "lead_status_changed":
      fields = [
        { key: "contact_name", label: "שם איש קשר" },
        { key: "company_name", label: "שם חברה" },
        { key: "phone", label: "טלפון" },
        { key: "email", label: "אימייל" },
        { key: "old_status", label: "סטטוס קודם" },
        { key: "new_status", label: "סטטוס חדש" },
      ];
      break;
    case "client_created":
    case "client_status_changed":
      fields = [
        { key: "name", label: "שם לקוח" },
        { key: "contact_name", label: "שם איש קשר" },
        { key: "phone", label: "טלפון" },
        { key: "email", label: "אימייל" },
      ];
      break;
    case "task_assigned":
    case "task_status_changed":
    case "task_overdue":
      fields = [
        { key: "title", label: "כותרת משימה" },
        { key: "assignee_name", label: "שם מבצע" },
      ];
      break;
    case "meeting_created":
      fields = [
        { key: "title", label: "כותרת פגישה" },
        { key: "date", label: "תאריך" },
      ];
      break;
    case "manual_command":
      fields = [
        { key: "command_text", label: "טקסט הפקודה" },
        { key: "user_name", label: "שם המשתמש" },
      ];
      break;
    case "whatsapp_message_received":
      fields = [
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
      break;
    case "integration_disconnected":
    case "integration_reconnected":
    case "ad_account_blocked":
      fields = [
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
      break;
    default:
      fields = [
        { key: "contact_name", label: "שם איש קשר" },
        { key: "phone", label: "טלפון" },
        { key: "email", label: "אימייל" },
      ];
      break;
  }

  // Add Facebook form fields if trigger is lead_created with facebook_form source
  if (
    triggerType === "lead_created" &&
    triggerConfig?.lead_source === "facebook_form"
  ) {
    const fbFields = triggerConfig?.facebook_form_fields as
      Array<{ key: string; label: string; type?: string }> | undefined;
    if (fbFields && Array.isArray(fbFields)) {
      const existingKeys = new Set(fields.map((f) => f.key));
      for (const fbField of fbFields) {
        const fieldKey = `fb_${fbField.key}`;
        if (!existingKeys.has(fieldKey)) {
          fields.push({
            key: fieldKey,
            label: `📋 ${fbField.label || fbField.key}`,
          });
        }
      }
    }
  }

  return fields;
}
