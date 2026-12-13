/** Input fields for meeting, WhatsApp and Telegram triggers. */
import type { FieldDef } from "./types";

function meetingFields(): Array<FieldDef> {
  return [
    {
      key: "title",
      label: "כותרת פגישה",
      type: "text",
      placeholder: "פגישה לדוגמה",
    },
    {
      key: "meeting_date",
      label: "תאריך",
      type: "text",
      placeholder: "2024-01-01",
    },
    {
      key: "meeting_time",
      label: "שעה",
      type: "text",
      placeholder: "10:00",
    },
    { key: "location", label: "מיקום", type: "text", placeholder: "משרד" },
    {
      key: "contact_name",
      label: "שם איש קשר",
      type: "text",
      placeholder: "ישראל ישראלי",
    },
    {
      key: "phone",
      label: "טלפון",
      type: "text",
      placeholder: "0501234567",
    },
  ];
}

function whatsappMessageFields(): Array<FieldDef> {
  return [
    {
      key: "phone",
      label: "מספר טלפון (עם קידומת)",
      type: "text",
      placeholder: "972501234567",
    },
    {
      key: "message",
      label: "תוכן ההודעה",
      type: "textarea",
      placeholder: "שלום, אני מעוניין לקבל מידע",
    },
    {
      key: "from_name",
      label: "שם השולח",
      type: "text",
      placeholder: "ישראל ישראלי",
    },
  ];
}

function telegramMessageFields(): Array<FieldDef> {
  return [
    {
      key: "chat_id",
      label: "Chat ID",
      type: "text",
      placeholder: "123456789",
    },
    {
      key: "message",
      label: "תוכן ההודעה",
      type: "textarea",
      placeholder: "שלום, אני מעוניין לקבל מידע",
    },
    {
      key: "from_name",
      label: "שם השולח",
      type: "text",
      placeholder: "ישראל ישראלי",
    },
  ];
}

export const MESSAGE_FIELDS: Record<string, () => Array<FieldDef>> = {
  meeting_created: meetingFields,
  meeting_updated: meetingFields,
  meeting_cancelled: meetingFields,
  whatsapp_message_received: whatsappMessageFields,
  carmen_whatsapp_session: whatsappMessageFields,
  telegram_message_received: telegramMessageFields,
};
