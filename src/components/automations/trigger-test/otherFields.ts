/** Input fields for email, Facebook, Instagram, webhook, payment, manual and scheduled triggers. */
import type { FieldDef } from "./types";

function emailFields(): Array<FieldDef> {
  return [
    {
      key: "from",
      label: "מאימייל",
      type: "text",
      placeholder: "sender@example.com",
    },
    {
      key: "subject",
      label: "נושא",
      type: "text",
      placeholder: "פנייה חדשה",
    },
    {
      key: "body",
      label: "תוכן",
      type: "textarea",
      placeholder: "תוכן המייל...",
    },
  ];
}

function facebookFields(): Array<FieldDef> {
  return [
    {
      key: "contact_name",
      label: "שם",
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
      key: "notes",
      label: "שדות טופס (fb_*)",
      type: "textarea",
      placeholder: "--- שדות טופס פייסבוק ---\nfb_full_name: ישראל ישראלי",
    },
  ];
}

function instagramFields(): Array<FieldDef> {
  return [
    {
      key: "from_username",
      label: "שם משתמש",
      type: "text",
      placeholder: "user123",
    },
    {
      key: "message",
      label: "הודעה",
      type: "textarea",
      placeholder: "שלום, ראיתי את הפרסום",
    },
  ];
}

function inboundWebhookFields(): Array<FieldDef> {
  return [
    {
      key: "_json_payload",
      label: "JSON Payload",
      type: "json",
      placeholder: '{"contact_name": "ישראל ישראלי", "phone": "0501234567"}',
    },
  ];
}

function stripeFields(): Array<FieldDef> {
  return [
    {
      key: "amount",
      label: "סכום (אגורות)",
      type: "text",
      placeholder: "9900",
    },
    {
      key: "customer_email",
      label: "אימייל לקוח",
      type: "text",
      placeholder: "customer@example.com",
    },
    {
      key: "customer_name",
      label: "שם לקוח",
      type: "text",
      placeholder: "ישראל ישראלי",
    },
  ];
}

function manualFields(): Array<FieldDef> {
  return [
    {
      key: "command_text",
      label: "פקודה",
      type: "textarea",
      placeholder: "הרץ בדיקה ידנית...",
    },
    {
      key: "user_name",
      label: "שם משתמש",
      type: "text",
      placeholder: "מנהל מערכת",
    },
  ];
}

function scheduledFields(): Array<FieldDef> {
  return [];
}

export const OTHER_FIELDS: Record<string, () => Array<FieldDef>> = {
  email_received: emailFields,
  facebook_lead_form: facebookFields,
  instagram_message: instagramFields,
  inbound_webhook_task: inboundWebhookFields,
  inbound_webhook_lead: inboundWebhookFields,
  stripe_payment: stripeFields,
  manual_command: manualFields,
  scheduled_daily: scheduledFields,
  scheduled_weekly: scheduledFields,
  scheduled_monthly: scheduledFields,
};
