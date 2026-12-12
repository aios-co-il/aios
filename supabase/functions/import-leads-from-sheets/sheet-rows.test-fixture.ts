/**
 * Seeded sheet contents for the import-leads-from-sheets characterization
 * test: header rows in both mapping modes and data rows whose cells mix every
 * phone, date, money, source and status shape the import reads.
 */

/** mulberry32: a small seeded generator in [0, 1). */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function pick<T>(rnd: () => number, items: ReadonlyArray<T>): T {
  return items[Math.floor(rnd() * items.length)];
}

export const PHONES = [
  "050-123 4567",
  "+972501234567",
  "0501234567",
  "(052) 765-4321",
  "972527654321",
  "abc",
  "",
  "03 555 1212",
];
export const EMAILS = [
  "dana@acme.co.il",
  "DANA@ACME.CO.IL",
  "no-at-sign",
  "x_y@b.com",
  "xzy@b.com",
  "",
];
const DATES = [
  "3/5/26",
  "1/2/55",
  "03/05/2026",
  "31/02/2026",
  "5-11-2025",
  "5.11.2025",
  "2026-11-30",
  "2026-13-01",
  "2026-11-30T10:20:30Z",
  "מאי 3, 2026",
  "יוני 31, 2026",
  "1/1/1800",
  "yesterday",
  "",
];
const MONEY = ["5,000", "₪1200.50", "-3", "0", "abc", "12k"];
const SOURCES = ["Facebook", "פייסבוק", "אתר", "linkedin", "tiktok", ""];
const STATUSES = ["New", "חדש", "won", "closed", "בטיפול", "unknown", ""];
const TEXTS = ["Acme", "  Beta Ltd  ", "דנה כהן", "", "Gamma"];

/** One cell value for a system field. */
export function cell(rnd: () => number, field: string): string {
  switch (field) {
    case "phone":
      return pick(rnd, PHONES);
    case "email":
      return pick(rnd, EMAILS);
    case "created_at":
    case "proposal_date":
    case "won_date":
      return pick(rnd, DATES);
    case "monthly_budget":
    case "three_month_budget":
    case "estimated_deal_value":
      return pick(rnd, MONEY);
    case "source":
      return pick(rnd, SOURCES);
    case "status":
      return pick(rnd, STATUSES);
    case "notes":
      return pick(rnd, ["call back", "  ", "", "הערה"]);
    default:
      return pick(rnd, TEXTS);
  }
}

export const MAPPED_FIELDS = [
  "company_name",
  "contact_name",
  "phone",
  "email",
  "created_at",
  "source",
  "status",
  "notes",
  "products",
  "campaign_name",
  "industry",
  "folder_link",
  "monthly_budget",
  "three_month_budget",
  "estimated_deal_value",
  "proposal_date",
  "won_date",
  "unknown_field",
];

export const LEGACY_HEADERS: Record<string, string> = {
  שם: "company_name",
  "שם חברה": "company_name",
  טלפון: "phone",
  אימייל: "email",
  "תאריך יצירה": "created_at",
  מקור: "source",
  סטטוס: "status",
  הערות: "notes",
  "איש קשר": "contact_name",
  Phone: "phone",
  EMAIL: "email",
  date: "created_at",
  Notes: "notes",
  ignored: "",
};

/** ilike with % and _ as wildcards, as PostgREST reads it. */
export function ilike(value: unknown, pattern: string): boolean {
  const re = pattern
    .split("")
    .map((ch) =>
      ch === "%"
        ? ".*"
        : ch === "_"
          ? "."
          : ch.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
    )
    .join("");
  return new RegExp(`^${re}$`, "i").test(String(value ?? ""));
}
