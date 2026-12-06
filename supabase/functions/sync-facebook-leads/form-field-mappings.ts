// A Facebook form's saved field mapping: which form field fills which lead
// column. The form settings store it as `field_mappings`, keyed by the form's
// own field names (Hebrew keys included).

/** Form field name → lead column, or "notes" / "skip". */
export type FieldMappings = Record<string, string>;

/** The contact fields the dedupe checks compare. */
export type LeadContact = { phone: string; email: string };

/** The mapping saved in a form's settings, or none. */
export function formFieldMappings(formMapping: unknown): FieldMappings {
  if (!formMapping || typeof formMapping !== "object") {
    return {};
  }
  const saved = (formMapping as { field_mappings?: unknown }).field_mappings;
  if (!saved || typeof saved !== "object") {
    return {};
  }
  return Object.fromEntries(
    Object.entries(saved).filter(
      (entry): entry is [string, string] =>
        typeof entry[1] === "string" && entry[1] !== "",
    ),
  );
}

/**
 * The last answered form field the mapping sends to `column`: the value
 * applyFieldMappings leaves in that column, so dedupe compares what is stored.
 */
export function mappedFieldValue(
  fieldData: Record<string, string>,
  fieldMappings: FieldMappings,
  column: string,
): string {
  let value = "";
  for (const [fbField, target] of Object.entries(fieldMappings)) {
    if (target === column && fieldData[fbField]) {
      value = fieldData[fbField];
    }
  }
  return value;
}

/** The phone and email dedupe checks use: the mapped field, else the standard keys. */
export function leadContactFields(
  fieldData: Record<string, string>,
  fieldMappings: FieldMappings,
): LeadContact {
  return {
    phone:
      mappedFieldValue(fieldData, fieldMappings, "phone") ||
      fieldData.phone_number ||
      fieldData.phone ||
      "",
    email:
      mappedFieldValue(fieldData, fieldMappings, "email") ||
      fieldData.email ||
      "",
  };
}

/** A pulled lead's saved mapping plus the phone and email its dedupe checks use. */
export function formLeadFields(
  formMapping: unknown,
  fieldData: Record<string, string>,
): LeadContact & { fieldMappings: FieldMappings } {
  const fieldMappings = formFieldMappings(formMapping);
  return { fieldMappings, ...leadContactFields(fieldData, fieldMappings) };
}

/** Copies each answered, mapped form field into its lead column; "notes" appends a line. */
export function applyFieldMappings(
  leadRecord: { notes?: string | null } & Record<string, unknown>,
  fieldData: Record<string, string>,
  fieldMappings: FieldMappings,
): void {
  for (const [fbField, column] of Object.entries(fieldMappings)) {
    const value = fieldData[fbField];
    if (column === "skip" || !value) {
      continue;
    }
    if (column === "notes") {
      leadRecord.notes = `${leadRecord.notes || ""}\n${fbField}: ${value}`;
    } else {
      leadRecord[column] = value;
    }
  }
}
