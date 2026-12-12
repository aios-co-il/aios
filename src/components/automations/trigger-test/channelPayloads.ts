/** Sample trigger data for message, Google, form, payment and other triggers. */
import type { TestPayload } from "./types";

function whatsappMessagePayload(): TestPayload {
  return {
    phone: "972501234567",
    message: "שלום, אני מעוניין לקבל מידע",
    from_name: "ישראל ישראלי",
  };
}

function carmenWhatsappPayload(): TestPayload {
  return {
    phone: "972501234567",
    message: "כרמן, מה שלומך?",
    from_name: "ישראל ישראלי",
  };
}

function telegramMessagePayload(): TestPayload {
  return {
    chat_id: "123456789",
    message: "שלום, אני מעוניין לקבל מידע",
    from_name: "ישראל ישראלי",
  };
}

function emailPayload(): TestPayload {
  return {
    from: "sender@example.com",
    subject: "פנייה חדשה",
    body: "שלום, אני מעוניין לקבל מידע נוסף",
  };
}

function googleSheetPayload(): TestPayload {
  return {
    row_data: {
      שם: "ישראל ישראלי",
      טלפון: "0501234567",
      אימייל: "test@example.com",
    },
    row_index: 2,
  };
}

function googleCalendarPayload(): TestPayload {
  return {
    event_title: "פגישה עם לקוח",
    event_start: new Date().toISOString(),
    attendees: ["test@example.com"],
  };
}

function googleFormPayload(): TestPayload {
  return {
    form_data: { שם: "ישראל ישראלי", טלפון: "0501234567" },
    form_id: "test_form",
  };
}

function scheduledPayload(): TestPayload {
  return {};
}

function facebookPayload(): TestPayload {
  return {
    contact_name: "ישראל ישראלי",
    phone: "0501234567",
    email: "test@example.com",
    source: "facebook",
    notes:
      "--- שדות טופס פייסבוק ---\nfb_full_name: ישראל ישראלי\nfb_phone_number: 0501234567",
  };
}

function instagramPayload(): TestPayload {
  return {
    from_username: "user123",
    message: "שלום, ראיתי את הפרסום שלכם",
    from_name: "ישראל ישראלי",
  };
}

function inboundWebhookPayload(): TestPayload {
  return {
    contact_name: "ישראל ישראלי",
    phone: "0501234567",
    email: "test@example.com",
    custom_field: "ערך מותאם",
  };
}

function stripePayload(): TestPayload {
  return {
    amount: 9900,
    currency: "ils",
    customer_email: "customer@example.com",
    customer_name: "ישראל ישראלי",
    status: "succeeded",
  };
}

function manualPayload(): TestPayload {
  return {
    command_text: "הרץ בדיקה ידנית",
    user_name: "מנהל מערכת",
  };
}

export const CHANNEL_PAYLOADS: Record<string, () => TestPayload> = {
  whatsapp_message_received: whatsappMessagePayload,
  carmen_whatsapp_session: carmenWhatsappPayload,
  telegram_message_received: telegramMessagePayload,
  email_received: emailPayload,
  google_sheet_new_row: googleSheetPayload,
  google_sheet_row_updated: googleSheetPayload,
  google_calendar_event_created: googleCalendarPayload,
  google_form_submitted: googleFormPayload,
  scheduled_daily: scheduledPayload,
  scheduled_weekly: scheduledPayload,
  scheduled_monthly: scheduledPayload,
  facebook_lead_form: facebookPayload,
  instagram_message: instagramPayload,
  inbound_webhook_task: inboundWebhookPayload,
  inbound_webhook_lead: inboundWebhookPayload,
  stripe_payment: stripePayload,
  manual_command: manualPayload,
};
