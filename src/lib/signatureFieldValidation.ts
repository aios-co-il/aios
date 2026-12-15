import type { SignatureFieldType } from "../components/signatures/signatureFieldTypes.ts";

// Keep these patterns in step with public.signature_field_value_is_valid, which
// enforces them on submit; this module only gives the signer feedback first.
const DIGITS = /^[0-9]+$/;
const ID_NUMBER = /^[0-9]{5,9}$/;
const PHONE = /^\+?[0-9]{9,15}$/;
const PHONE_SEPARATORS = /[\s().-]/g;
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/;
const HAS_DIGIT = /[0-9]/;
const NAME_TYPES = new Set<SignatureFieldType>([
  "first_name",
  "last_name",
  "full_name",
]);

/** Keyboard hints and direction for a field's input. */
export function fieldInputMode(type: SignatureFieldType): {
  inputMode?: "numeric" | "tel" | "email";
  dir: "ltr" | "rtl";
} {
  if (type === "id_number" || type === "number") {
    return { inputMode: "numeric", dir: "ltr" };
  }
  if (type === "phone") {
    return { inputMode: "tel", dir: "ltr" };
  }
  if (type === "email") {
    return { inputMode: "email", dir: "ltr" };
  }
  return { dir: "rtl" };
}

/** Drops characters a field type can never hold, as the signer types. */
export function sanitizeFieldInput(
  type: SignatureFieldType,
  value: string,
): string {
  if (type === "id_number" || type === "number") {
    return value.replace(/[^0-9]/g, "");
  }
  if (type === "phone") {
    return value.replace(/[^0-9+\s().-]/g, "");
  }
  if (type === "email") {
    return value.replace(/\s/g, "");
  }
  if (NAME_TYPES.has(type)) {
    return value.replace(/[0-9]/g, "");
  }
  return value;
}

/** Hebrew error for a filled value that does not fit its type; null when it fits or is empty. */
export function fieldValueError(
  type: SignatureFieldType,
  value: string | undefined,
): string | null {
  // Trim spaces only, as btrim does on the server, so both sides judge the same text.
  const trimmed = value?.replace(/^ +| +$/g, "") ?? "";
  if (!trimmed) {
    return null;
  }
  if (type === "id_number" && !ID_NUMBER.test(trimmed)) {
    return "ח.פ / ת.ז: יש להזין 5 עד 9 ספרות";
  }
  if (type === "number" && !DIGITS.test(trimmed)) {
    return "יש להזין ספרות בלבד";
  }
  if (type === "phone" && !PHONE.test(trimmed.replace(PHONE_SEPARATORS, ""))) {
    return "מספר הטלפון אינו תקין";
  }
  if (type === "email" && !EMAIL.test(trimmed)) {
    return "כתובת המייל אינה תקינה";
  }
  if (NAME_TYPES.has(type) && HAS_DIGIT.test(trimmed)) {
    return "שם לא יכול להכיל ספרות";
  }
  return null;
}
