import type { TestLead } from "./types";

const FACEBOOK_NOTE_META_KEYS = new Set([
  "leadgen_id",
  "facebook lead id",
  "facebook form",
  "form id",
  "created",
]);

/** The fb_ parameters a lead's notes carry, as the test passes them. */
export function parseFacebookParamsFromNotes(notes?: string | null) {
  const params: Array<{ key: string; value: string }> = [];
  if (!notes) {
    return params;
  }
  for (const line of String(notes).split("\n")) {
    if (line.includes("--- שדות טופס פייסבוק ---")) {
      continue;
    }
    const fbMatch = line.match(/^(fb_[^:]+):\s*(.+)$/);
    if (fbMatch) {
      params.push({ key: fbMatch[1].trim(), value: fbMatch[2].trim() });
      continue;
    }
    const kvMatch = line.match(/^([^:]+):\s*(.+)$/);
    if (kvMatch) {
      const rawKey = kvMatch[1].trim();
      if (!FACEBOOK_NOTE_META_KEYS.has(rawKey.toLowerCase())) {
        params.push({ key: `fb_${rawKey}`, value: kvMatch[2].trim() });
      }
    }
  }
  return params;
}

/**
 * Shapes a lead read from Facebook like a CRM lead row, so the list and the
 * test run treat both the same; its answers go in notes as fb_ lines.
 */
export function facebookLeadToTestLead(fb: {
  leadgen_id: string;
  form_id: string;
  created_time: string;
  field_data: Record<string, string>;
}): TestLead {
  const f = fb.field_data || {};
  const name =
    f.full_name ||
    `${f.first_name || ""} ${f.last_name || ""}`.trim() ||
    f.name ||
    "";
  return {
    id: `fb:${fb.leadgen_id}`,
    fromFacebook: true,
    facebook_form_id: fb.form_id,
    facebook_leadgen_id: fb.leadgen_id,
    company_name: f.company_name || name || "ליד מפייסבוק",
    contact_name: name,
    phone: f.phone_number || f.phone || "",
    email: f.email || "",
    source: "facebook",
    created_at: fb.created_time,
    notes: [
      `Facebook Lead ID: ${fb.leadgen_id}`,
      `Form ID: ${fb.form_id}`,
      ...Object.entries(f)
        .filter(([, v]) => v)
        .map(([k, v]) => `fb_${k}: ${v}`),
    ].join("\n"),
  };
}

/** The list name: a Facebook lead's real name when its company is generic. */
export function leadDisplayName(lead: TestLead) {
  const displayName = lead.company_name || "ללא שם";
  if (displayName === "ליד מפייסבוק" && lead.notes) {
    const nameMatch = lead.notes.match(
      /fb_(?:שם_מלא|שם|full_name|name):\s*(.+)/i,
    );
    if (nameMatch) {
      return `${nameMatch[1].trim()} (FB)`;
    }
  }
  return displayName;
}

/** Leads whose name, company, phone or email contains the search. */
export function searchLeads(leads: Array<TestLead>, searchQuery: string) {
  if (!searchQuery) {
    return leads;
  }
  const q = searchQuery.toLowerCase();
  return leads.filter(
    (l) =>
      (l.company_name || "").toLowerCase().includes(q) ||
      (l.contact_name || "").toLowerCase().includes(q) ||
      (l.phone || "").includes(q) ||
      (l.email || "").toLowerCase().includes(q),
  );
}
