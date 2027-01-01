/** The fields a signature document can hold; the app's screens and the edge functions share them. */

/** A field's box, in percent of the page from its top left corner; `page` counts from 1. */
export type SignaturePosition = {
  x: number;
  y: number;
  width: number;
  height: number;
  page: number;
};

export type SignatureFieldType =
  | "signature"
  | "signature_stamp"
  | "text"
  | "first_name"
  | "last_name"
  | "full_name"
  | "company_name"
  | "phone"
  | "email"
  | "number"
  | "address"
  | "date"
  | "id_number";

export type DocumentField = {
  id: string;
  type: SignatureFieldType;
  label: string;
  position: SignaturePosition;
  required?: boolean;
  recipient_index?: number;
  /** none leaves the field empty. full_name and company_name fill from the lead or client. */
  autofill?: "none" | "full_name" | "company_name";
};

export const SIGNATURE_FIELD_OPTIONS: Array<{
  type: SignatureFieldType;
  label: string;
  width: number;
  height: number;
}> = [
  { type: "signature", label: "חתימה", width: 28, height: 10 },
  { type: "signature_stamp", label: "חתימה עם חותמת", width: 30, height: 12 },
  { type: "text", label: "שדה כללי", width: 22, height: 5 },
  { type: "first_name", label: "שם פרטי", width: 18, height: 5 },
  { type: "last_name", label: "שם משפחה", width: 18, height: 5 },
  { type: "full_name", label: "שם מלא", width: 24, height: 5 },
  { type: "company_name", label: "שם החברה", width: 26, height: 5 },
  { type: "phone", label: "טלפון", width: 20, height: 5 },
  { type: "email", label: "מייל", width: 26, height: 5 },
  { type: "number", label: "מספר", width: 18, height: 5 },
  { type: "address", label: "כתובת", width: 30, height: 6 },
  { type: "date", label: "תאריך", width: 14, height: 5 },
  { type: "id_number", label: "ח.פ / ת.ז", width: 18, height: 5 },
];

/** Whether the signer draws a signature in this type of field. */
export function isSignatureFieldType(type: string | undefined | null): boolean {
  return type === "signature" || type === "signature_stamp";
}

/** The Hebrew name of a field type. */
export function getFieldLabel(type: SignatureFieldType): string {
  return SIGNATURE_FIELD_OPTIONS.find((o) => o.type === type)?.label ?? type;
}

/** The size a new field of this type gets, in percent of the page. */
export function getDefaultFieldSize(type: SignatureFieldType) {
  const opt = SIGNATURE_FIELD_OPTIONS.find((o) => o.type === type);
  return { width: opt?.width ?? 20, height: opt?.height ?? 4 };
}

/** A new field of this type for the signer at `recipientIndex`. */
export function createDocumentField(
  type: SignatureFieldType,
  position: SignaturePosition,
  recipientIndex = 0,
): DocumentField {
  return {
    id: crypto.randomUUID(),
    type,
    // Generic fields have no title — the PDF already shows what to fill.
    label: type === "text" ? "" : getFieldLabel(type),
    position,
    required: type !== "text",
    autofill:
      type === "company_name"
        ? "company_name"
        : type === "full_name" || type === "first_name" || type === "last_name"
          ? "full_name"
          : "none",
    recipient_index: recipientIndex,
  };
}
