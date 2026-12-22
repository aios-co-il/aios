import {
  DEFAULT_FIELDS,
  TRIGGER_FIELDS,
} from "./available-fields/triggerFields";

// Available fields by trigger type
export function getAvailableFields(
  triggerType: string | undefined,
  triggerConfig?: Record<string, any>,
): Array<{ key: string; label: string }> {
  // Fresh objects each call, as callers may change the list they get.
  const fields: Array<{ key: string; label: string }> = (
    triggerType &&
    Object.prototype.hasOwnProperty.call(TRIGGER_FIELDS, triggerType)
      ? TRIGGER_FIELDS[triggerType]
      : DEFAULT_FIELDS
  ).map((field) => ({ ...field }));

  // Add Facebook form fields if trigger is lead_created with facebook_form source
  if (
    triggerType === "lead_created" &&
    triggerConfig?.lead_source === "facebook_form"
  ) {
    const fbFields = triggerConfig?.facebook_form_fields as
      Array<{ key: string; label: string; type?: string }> | undefined;
    if (fbFields && Array.isArray(fbFields)) {
      const existingKeys = new Set(fields.map((f) => f.key));
      for (const fbField of fbFields) {
        const fieldKey = `fb_${fbField.key}`;
        if (!existingKeys.has(fieldKey)) {
          fields.push({
            key: fieldKey,
            label: `📋 ${fbField.label || fbField.key}`,
          });
        }
      }
    }
  }

  return fields;
}
