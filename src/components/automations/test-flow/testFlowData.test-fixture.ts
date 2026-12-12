/** Rows the flow test dialog's fake Supabase serves: leads, chat messages, Facebook pulls. */
const FB_NOTES =
  "Facebook Lead ID: 77\nForm ID: f-1\nCreated: x\n--- שדות טופס פייסבוק ---\nfb_שם_מלא: רינה כהן\nעיר: חיפה\nשורה חופשית";
export const LEADS = [
  {
    id: "l-1",
    company_name: "ליד מפייסבוק",
    contact_name: "רינה",
    phone: "0501111",
    email: "R@X.co",
    source: "facebook",
    notes: FB_NOTES,
    industry: "food",
    manychat_subscriber_id: "mc-1",
    created_at: "2026-12-10T10:00:00Z",
  },
  {
    id: "l-2",
    company_name: null,
    contact_name: "יוסי",
    phone: null,
    email: null,
    source: null,
    notes: null,
    created_at: "2026-12-09T10:00:00Z",
  },
  {
    id: "l-3",
    company_name: "מאפה",
    contact_name: null,
    phone: "0529",
    email: "b@y.co",
    source: "site",
    notes: "fb_city: אילת\nleadgen_id: 5",
    created_at: "2026-12-01T10:00:00Z",
  },
];
export const MESSAGES = {
  group: {
    sender_name: "דנה",
    sender_phone: "97250",
    message_text: "שלום ".repeat(50),
    group_id: "g-1",
    lead_id: null,
    client_id: null,
    connection_user_id: "u-1",
    direction: "inbound",
    created_at: "2026-12-11T08:00:00Z",
    whatsapp_groups: { id: "g-1", group_name: "צוות", group_chat_id: "1@g" },
  },
  lead: {
    sender_name: null,
    sender_phone: null,
    message_text: null,
    group_id: null,
    lead_id: "l-9",
    client_id: null,
    connection_user_id: null,
    direction: "outbound",
    created_at: null,
    whatsapp_groups: null,
  },
};
export const FB_PULL = [
  {
    leadgen_id: "900",
    form_id: "f-1",
    created_time: "2026-12-10T12:00:00Z",
    field_data: { full_name: "אבי לוי", phone_number: "0533", email: "" },
  },
  {
    leadgen_id: "901",
    form_id: "f-1",
    created_time: "2026-12-12T12:00:00Z",
    field_data: { first_name: "נועה", company_name: "סטודיו" },
  },
];
