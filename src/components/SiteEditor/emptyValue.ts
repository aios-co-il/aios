import type { Field } from "@functions/_shared/site/fields.ts";

/** A starting value for a new entry of `field`: what a new list item or optional field holds. */
export function emptyValue(field: Field): unknown {
  switch (field.kind) {
    case "toggle":
      return false;
    case "number":
      return field.min;
    case "choice":
      return field.options[0]?.value ?? "";
    case "list":
      return Array.from({ length: field.min }, () => emptyValue(field.item));
    case "group":
      return Object.fromEntries(
        Object.entries(field.fields)
          .filter(([, child]) => !child.optional)
          .map(([key, child]) => [key, emptyValue(child)]),
      );
    case "variants": {
      const [tag, group] = Object.entries(field.variants)[0] ?? [];
      return group
        ? { ...(emptyValue(group) as object), [field.tag]: tag }
        : {};
    }
    case "color":
      return "#000000";
    default:
      return "";
  }
}

/** Whether `value` is a plain object. */
export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
