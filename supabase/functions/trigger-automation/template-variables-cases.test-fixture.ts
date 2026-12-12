// Seeded templates and data for template-variables' characterization test.
export function rng(seed: number): () => number {
  let s = Math.imul(seed + 1, 2654435761) >>> 0 || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

export function pick<T>(r: () => number, items: ReadonlyArray<T>): T {
  return items[Math.floor(r() * items.length)];
}

const KEYS = [
  "contact_name",
  "company_name",
  "name",
  "phone",
  "email",
  "status",
  "old_status",
  "new_status",
  "task_title",
  "task_status",
  "client_name",
  "campaigner_name",
  "agency_name",
  "priority",
  "due_date",
  "message_text",
  "sender_name",
  "sender_phone",
  "group_name",
  "group_invite_link",
  "fb_full_name",
  "fb_name",
  "fb_full name",
  "fb_phone_number",
  "fb_phone",
  "fb_phone number",
  "fb_email",
  "custom field",
  "custom_field",
  "Budget",
  "date",
  "tasks_link",
];
const VALUES = [
  "Dana",
  "",
  "0501234567",
  0,
  42,
  true,
  false,
  null,
  undefined,
  { a: 1 },
  ["x"],
  "HIGH",
  "low",
  "Medium",
  "2026-03-04T10:00:00Z",
  "not a date",
  "שלום",
];
const TOKENS = [
  ...KEYS,
  "date",
  "time",
  "day_of_week",
  "leads_link",
  "clients_link",
  "fb_שם_מלא",
  "fb שם מלא",
  "fb_שם",
  "fb_מספר_טלפון",
  "fb_מספר טלפון",
  "fb_טלפון",
  "fb_אימייל",
  "fb_מייל",
  "FB-Phone.Number",
  " phone ",
  "Custom-Field",
  "unknown",
  "budget!",
  "",
];

export function data(r: () => number): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  const n = Math.floor(r() * 9);
  for (let i = 0; i < n; i++) {
    out[pick(r, KEYS)] = pick(r, VALUES);
  }
  return out;
}

export function template(r: () => number): string {
  const parts: Array<string> = [];
  const n = 1 + Math.floor(r() * 6);
  for (let i = 0; i < n; i++) {
    parts.push(pick(r, ["Hi ", " - ", "\n", "{{", "}} ", "text "]));
    parts.push(`{{${pick(r, TOKENS)}}}`);
  }
  return parts.join("");
}

export const NOWS = [
  Date.UTC(2026, 0, 3, 8, 5),
  Date.UTC(2026, 6, 15, 23, 59),
  Date.UTC(2026, 11, 12, 0, 0),
];
