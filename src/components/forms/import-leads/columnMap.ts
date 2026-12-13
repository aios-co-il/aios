import type { FieldMapping } from "./types";

/** Column name → the system field it fills, for mapped columns only. */
export function fieldMapOf(
  mappings: Array<FieldMapping>,
): Record<string, string> {
  const fieldMap: Record<string, string> = {};
  mappings.forEach((m) => {
    if (m.systemField) {
      fieldMap[m.csvColumn] = m.systemField;
    }
  });
  return fieldMap;
}

/** The columns mapped to updates, in the order of their numbers (עדכון 1, 2, …). */
export function updateColumnsOf(fieldMap: Record<string, string>) {
  return Object.entries(fieldMap)
    .filter((entry) => entry[1] === "updates")
    .map((entry) => entry[0])
    .sort((a, b) => {
      // Sort by number in column name (עדכון 1, עדכון 2, etc.)
      const numA = parseInt(a.match(/\d+/)?.[0] || "0");
      const numB = parseInt(b.match(/\d+/)?.[0] || "0");
      return numA - numB;
    });
}
