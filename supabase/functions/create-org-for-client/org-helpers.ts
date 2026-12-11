export const ALL_MODULES = [
  "dashboard",
  "clients",
  "leads",
  "tasks",
  "agencies",
  "campaigners",
  "sales_people",
  "suppliers",
  "client_onboarding",
  "finance",
  "finance_view",
  "users",
  "tenants",
  "reports",
  "sales_dashboard",
  "lead_integrations",
  "time_tracking",
  "automations",
];

export function generateSlug(name: string): string {
  let slug = name
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "")
    .trim();
  if (!slug || slug === "-" || slug.length < 2) {
    slug = `org-${crypto.randomUUID().slice(0, 8)}`;
  }
  return slug;
}

export function asStringArray(value: unknown): Array<string> {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.filter(
    (v): v is string => typeof v === "string" && v.length > 0,
  );
}
