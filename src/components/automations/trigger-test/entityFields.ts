/** Input fields for lead, client and task triggers. */
import type { FieldDef } from "./types";

function leadFields(): Array<FieldDef> {
  return [
    {
      key: "contact_name",
      label: "שם ליד",
      type: "text",
      placeholder: "ישראל ישראלי",
    },
    {
      key: "phone",
      label: "טלפון",
      type: "text",
      placeholder: "0501234567",
    },
    {
      key: "email",
      label: "אימייל",
      type: "text",
      placeholder: "test@example.com",
    },
    {
      key: "source",
      label: "מקור",
      type: "select",
      options: [
        { value: "facebook", label: "פייסבוק" },
        { value: "instagram", label: "אינסטגרם" },
        { value: "website", label: "אתר" },
        { value: "referral", label: "הפניה" },
        { value: "other", label: "אחר" },
      ],
    },
    {
      key: "notes",
      label: "הערות",
      type: "textarea",
      placeholder: "הערות נוספות...",
    },
  ];
}

function clientFields(): Array<FieldDef> {
  return [
    {
      key: "contact_name",
      label: "שם לקוח",
      type: "text",
      placeholder: "לקוח לדוגמה",
    },
    {
      key: "phone",
      label: "טלפון",
      type: "text",
      placeholder: "0521234567",
    },
    {
      key: "email",
      label: "אימייל",
      type: "text",
      placeholder: "client@example.com",
    },
  ];
}

function taskFields(): Array<FieldDef> {
  return [
    {
      key: "title",
      label: "כותרת משימה",
      type: "text",
      placeholder: "משימה לדוגמה",
    },
    {
      key: "description",
      label: "תיאור",
      type: "textarea",
      placeholder: "תיאור המשימה",
    },
    {
      key: "status",
      label: "סטאטוס",
      type: "select",
      options: [
        { value: "pending", label: "ממתין" },
        { value: "in_progress", label: "בביצוע" },
        { value: "completed", label: "הושלם" },
      ],
    },
  ];
}

export const ENTITY_FIELDS: Record<string, () => Array<FieldDef>> = {
  lead_created: leadFields,
  lead_updated: leadFields,
  lead_status_changed: leadFields,
  lead_note_added: leadFields,
  lead_inactive_days: leadFields,
  client_created: clientFields,
  client_status_changed: clientFields,
  client_note_added: clientFields,
  task_created: taskFields,
  task_status_changed: taskFields,
  task_completed: taskFields,
  task_assigned: taskFields,
  task_collaborator_added: taskFields,
  task_update_added: taskFields,
  task_overdue: taskFields,
};
