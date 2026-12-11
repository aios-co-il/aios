import {
  isSignatureFieldType,
  type DocumentField,
} from "@/components/signatures/signatureFieldTypes";
import { isFieldRequired } from "@/lib/signatureFieldGuide";

/** Where each fillable field takes its value from, before the sender edits it. */
export function initialFieldMap(
  fields: Array<DocumentField>,
): Record<string, string> {
  return Object.fromEntries(
    fields
      .filter((field) => !isSignatureFieldType(field.type))
      .map((field) => [
        field.id,
        field.autofill === "none"
          ? "none"
          : field.autofill ||
            (field.type === "text" || field.type === "date"
              ? "none"
              : field.type),
      ]),
  );
}

/** Which fields the signer must fill, as the document stores them. */
export function initialFieldRequired(
  fields: Array<DocumentField>,
): Record<string, boolean> {
  return Object.fromEntries(
    fields.map((field) => [field.id, isFieldRequired(field)]),
  );
}

/** The contact values a field can be filled from, in menu order. */
export const FIELD_AUTOFILL_OPTIONS: Array<[value: string, label: string]> = [
  ["none", "בלי מילוי"],
  ["full_name", "שם מלא"],
  ["first_name", "שם פרטי"],
  ["last_name", "שם משפחה"],
  ["company_name", "חברה"],
  ["phone", "טלפון"],
  ["email", "אימייל"],
  ["address", "כתובת"],
  ["id_number", "ח.פ / ת.ז"],
  ["today", "תאריך היום"],
];
