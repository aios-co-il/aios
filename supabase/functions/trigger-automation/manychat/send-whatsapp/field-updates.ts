import { sanitizeTemplateParameter } from "../../../_shared/meta-whatsapp.ts";
import { replaceTemplateVariables } from "../../template-variables.ts";
import { syncManyChatLeadAlertFields } from "../lead-alert-fields.ts";
import { MANYCHAT_BASE_URL } from "../integration.ts";

export interface ManyChatFieldUpdate {
  field_id?: number;
  field_name?: string;
  field_value: string;
}

const MEETING_FIELDS: Array<[mappingKey: string, dataKey: string]> = [
  ["date", "meeting_date"],
  ["time", "meeting_time"],
  ["location", "meeting_location"],
  ["contact", "contact_name"],
];

/** Legacy meeting keys from `field_mapping` (date, time, location, contact). */
function meetingFieldUpdates(
  fieldMapping: any,
  data: any,
): Array<ManyChatFieldUpdate> {
  const updates: Array<ManyChatFieldUpdate> = [];
  for (const [mappingKey, dataKey] of MEETING_FIELDS) {
    if (fieldMapping?.[mappingKey] && data[dataKey]) {
      updates.push({
        field_id: parseInt(fieldMapping[mappingKey]),
        field_value: String(data[dataKey]),
      });
    }
  }
  return updates;
}

function templateFieldUpdate(
  entry: any,
  data: any,
): ManyChatFieldUpdate | null {
  if (!entry || typeof entry !== "object") {
    return null;
  }
  const fieldId = Number.parseInt(String(entry.field_id ?? "").trim(), 10);
  const fieldName =
    typeof entry.field_name === "string" ? entry.field_name.trim() : "";
  const template = String(entry.value_template ?? entry.value ?? "");
  if (!template || (!Number.isFinite(fieldId) && !fieldName)) {
    return null;
  }
  // Always write a value: skipping empties left stale ManyChat fields (the
  // previous lead's name/phone) and unresolved {{lead_email}} literals.
  const resolvedRaw = replaceTemplateVariables(
    template,
    { ...data },
    undefined,
  ).trim();
  const unresolved = /\{\{[^}]+\}\}/.test(resolvedRaw);
  const resolved =
    !resolvedRaw || unresolved
      ? sanitizeTemplateParameter("")
      : sanitizeTemplateParameter(resolvedRaw);
  return {
    ...(Number.isFinite(fieldId) ? { field_id: fieldId } : {}),
    ...(fieldName ? { field_name: fieldName } : {}),
    field_value: resolved,
  };
}

/**
 * The custom-field writes for one send: legacy meeting keys, then lead-alert
 * `custom_fields: [{ field_id|field_name, value_template }]`.
 */
export function buildFieldUpdates(
  config: any,
  data: any,
): Array<ManyChatFieldUpdate> {
  const updates = meetingFieldUpdates(config.field_mapping, data);
  const customFields = Array.isArray(config.custom_fields)
    ? config.custom_fields
    : [];
  for (const entry of customFields) {
    const update = templateFieldUpdate(entry, data);
    if (update) {
      updates.push(update);
    }
  }
  return updates;
}

/** Writes the fields and throws when ManyChat does not show them before the send. */
export async function syncFieldsBeforeSend(
  apiKey: string,
  subscriberIdNum: number,
  updates: Array<ManyChatFieldUpdate>,
): Promise<void> {
  if (updates.length === 0) {
    return;
  }
  const sync = await syncManyChatLeadAlertFields(
    MANYCHAT_BASE_URL,
    apiKey,
    subscriberIdNum,
    updates,
  );
  if (!sync.ok) {
    console.error(
      "[send_whatsapp] custom fields not verified before send:",
      sync.mismatches,
    );
    throw new Error(
      `שדות ManyChat לא התעדכנו לפני שליחה (${sync.mismatches.slice(0, 2).join("; ")})`,
    );
  }
}

export function resolvedFieldsOf(
  updates: Array<ManyChatFieldUpdate>,
): Record<string, string> {
  return Object.fromEntries(
    updates
      .filter((fieldUpdate) => fieldUpdate.field_name)
      .map((fieldUpdate) => [
        String(fieldUpdate.field_name),
        fieldUpdate.field_value,
      ]),
  );
}
