import {
  LEAD_TABLE_COLUMN_PREF_PREFIX,
  isLeadTableColumnPreferenceKey,
} from "./columnFields";

export function getLeadTableCustomColumns<
  T extends {
    field_key: string;
    field_label: string;
    field_type: string;
    sort_order?: number;
  },
>(
  fields: Array<T>,
  systemFieldKeys: ReadonlySet<string>,
): Array<T & { visibilityKey: string }> {
  return fields
    .filter(
      (field) =>
        !systemFieldKeys.has(field.field_key) &&
        !isLeadTableColumnPreferenceKey(field.field_key),
    )
    .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
    .map((field) => ({
      ...field,
      visibilityKey: `${LEAD_TABLE_COLUMN_PREF_PREFIX}${field.field_key}`,
    }));
}

/**
 * A tenant custom field is shown as a table column unless the org hid that column.
 * Without a column preference it follows the field's own visibility, so a field
 * the edit dialog shows also appears in the table.
 */
export function isLeadTableCustomColumnVisible(
  field: { visibilityKey: string; is_visible?: boolean },
  isFieldVisible: (key: string, defaultVisible?: boolean) => boolean,
): boolean {
  return isFieldVisible(field.visibilityKey, field.is_visible ?? true);
}
