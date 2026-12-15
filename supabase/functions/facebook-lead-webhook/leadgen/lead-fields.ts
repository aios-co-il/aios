/** A lead as the Graph API answers it. */
export type FacebookLead = {
  field_data?: Array<{ name?: string; values?: Array<string> }>;
};

/** Each form field's first answer, by field name. */
export function fieldDataOf(lead: FacebookLead): Record<string, string> {
  const fieldData: Record<string, string> = {};
  for (const field of lead.field_data || []) {
    fieldData[String(field.name)] = field.values?.[0] || "";
  }
  return fieldData;
}

/**
 * Name, phone and email from custom fields whose labels say so (Hebrew or
 * English), the first match of each; `start` holds values already known.
 */
export function detectContactFields(
  lead: FacebookLead,
  start: { name: string | null; phone: string | null; email: string | null },
) {
  let { name, phone, email } = start;
  for (const field of lead.field_data || []) {
    const val = field.values?.[0] || "";
    if (!val) {
      continue;
    }
    const lbl = (field.name || "").toLowerCase();
    if (!name && (lbl.includes("שם") || lbl.includes("name"))) {
      name = val;
    }
    if (
      !phone &&
      (lbl.includes("טלפון") || lbl.includes("phone") || lbl.includes("נייד"))
    ) {
      phone = val;
    }
    if (
      !email &&
      (lbl.includes("אימייל") ||
        lbl.includes("דוא") ||
        lbl.includes("email") ||
        lbl.includes("mail"))
    ) {
      email = val;
    }
  }
  return { name, phone, email };
}

/** The lead's notes: its ids and source, then every answered field as fb_<name>. */
export function leadNotes(
  leadgenId: string,
  formId: string,
  source: string,
  fieldData: Record<string, string>,
): string {
  const lines = [
    `leadgen_id: ${leadgenId}`,
    `Facebook Form: ${formId}`,
    `Source: ${source}`,
  ];
  for (const [k, v] of Object.entries(fieldData)) {
    if (v) {
      lines.push(`fb_${k}: ${v}`);
    }
  }
  return lines.join("\n");
}

/** Every field as fb_<name>, so templates like {{fb_full name}} work. */
export function fbPrefixedFields(
  fieldData: Record<string, string>,
): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const [k, v] of Object.entries(fieldData)) {
    fields[`fb_${k}`] = v;
  }
  return fields;
}

/** The lead from the Graph API, or null (logged) when Meta refuses. */
export async function fetchFacebookLead(
  leadgenId: string,
  accessToken: string,
  failureLog: string,
): Promise<FacebookLead | null> {
  const response = await fetch(
    `https://graph.facebook.com/v21.0/${leadgenId}?access_token=${accessToken}`,
  );
  if (!response.ok) {
    console.error(failureLog, await response.text());
    return null;
  }
  return await response.json();
}
