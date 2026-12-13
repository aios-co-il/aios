// Name, phone and email of a flow form's lead, read through the trigger's
// facebook_form_fields (typed fields first, CUSTOM labels by keyword).

export type FlowContact = {
  company: string;
  contact: string | null;
  phone: string | null;
  email: string | null;
};

export function flowContact(
  formFields: Array<any>,
  fieldData: Record<string, string>,
): FlowContact {
  let mappedName: string | null = null;
  let mappedPhone: string | null = null;
  let mappedEmail: string | null = null;

  for (const ff of formFields) {
    const val = fieldData[ff.key] || fieldData[ff.label] || "";
    if (!val) {
      continue;
    }
    if (ff.type === "FULL_NAME") {
      mappedName = val;
    } else if (ff.type === "PHONE") {
      mappedPhone = val;
    } else if (ff.type === "EMAIL") {
      mappedEmail = val;
    } else if (ff.type === "CUSTOM") {
      // Heuristic: check label/key for name/phone/email keywords
      const lbl = (ff.label || ff.key || "").toLowerCase();
      if (!mappedName && (lbl.includes("שם") || lbl.includes("name"))) {
        mappedName = val;
      }
      if (
        !mappedPhone &&
        (lbl.includes("טלפון") || lbl.includes("phone") || lbl.includes("נייד"))
      ) {
        mappedPhone = val;
      }
      if (
        !mappedEmail &&
        (lbl.includes("אימייל") ||
          lbl.includes("דוא") ||
          lbl.includes("email") ||
          lbl.includes("mail"))
      ) {
        mappedEmail = val;
      }
    }
  }

  const resolvedName =
    mappedName ||
    fieldData.full_name ||
    fieldData.company ||
    fieldData.name ||
    null;
  const resolvedContact =
    mappedName ||
    fieldData.full_name ||
    `${fieldData.first_name || ""} ${fieldData.last_name || ""}`.trim() ||
    null;
  return {
    company: resolvedName || "ליד מפייסבוק",
    contact: resolvedContact,
    phone: mappedPhone || fieldData.phone_number || fieldData.phone || null,
    email: mappedEmail || fieldData.email || null,
  };
}
