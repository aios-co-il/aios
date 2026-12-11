import { contactValue, type SignatureContact } from "./contact.ts";

/** Sets `required` on the fields `fieldRequired` names. */
export function applyFieldRequiredFlags(
  fields: unknown,
  fieldRequired?: Record<string, boolean> | null,
): Array<unknown> {
  const list = Array.isArray(fields) ? fields : [];
  if (!fieldRequired) {
    return list;
  }
  return list.map((field) => {
    if (!field || typeof field !== "object") {
      return field;
    }
    const id = (field as { id?: unknown }).id;
    if (typeof id !== "string" || !(id in fieldRequired)) {
      return field;
    }
    return {
      ...(field as Record<string, unknown>),
      required: fieldRequired[id] === true,
    };
  });
}

/** The first signature (or stamp) field's position, if any. */
export function firstSignaturePosition(documentFields: unknown) {
  return Array.isArray(documentFields)
    ? documentFields.find(
        (f: { type?: string }) =>
          f.type === "signature" || f.type === "signature_stamp",
      )?.position
    : null;
}

/**
 * Prefilled values for one recipient's fields: the field map's source, else
 * the field's own autofill, else its type; date and text fields stay empty.
 */
export function buildFieldPrefillFromContact(
  documentFields: unknown,
  contact: SignatureContact,
  recipientIndex = 0,
  fieldMap?: Record<string, string> | null,
): Record<string, string> {
  if (!Array.isArray(documentFields)) {
    return {};
  }
  const prefill: Record<string, string> = {};
  for (const field of documentFields) {
    if (!field || typeof field !== "object") {
      continue;
    }
    const f = field as { id?: string; type?: string; recipient_index?: number };
    if ((f.recipient_index ?? 0) !== recipientIndex) {
      continue;
    }
    if (
      !f.id ||
      !f.type ||
      f.type === "signature" ||
      f.type === "signature_stamp"
    ) {
      continue;
    }
    const mapped = fieldMap?.[f.id];
    const stored = (field as { autofill?: string }).autofill;
    const source =
      mapped === "" || mapped === "none"
        ? ""
        : mapped ||
          (stored === "none" ? "" : stored) ||
          (f.type === "date" || f.type === "text" ? "" : f.type);
    if (!source) {
      continue;
    }
    const val = contactValue(contact, source);
    if (val?.trim()) {
      prefill[f.id] = val.trim();
    }
  }
  return prefill;
}
