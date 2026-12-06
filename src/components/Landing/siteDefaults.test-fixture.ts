import type { Field } from "@functions/_shared/site/fields.ts";

/**
 * Every text, link and file name in `value`, found through the fields that hold them. Choices,
 * switches, numbers, colors and ids are settings, not words a page shows, so they are left out.
 */
export function contentStrings(field: Field, value: unknown): Array<string> {
  if (typeof value === "string") {
    return stringsOfText(field, value);
  }

  if (Array.isArray(value) && field.kind === "list") {
    return value.flatMap((entry) => contentStrings(field.item, entry));
  }

  if (isRecord(value) && field.kind === "group") {
    return Object.entries(field.fields).flatMap(([key, child]) =>
      contentStrings(child, value[key]),
    );
  }

  if (isRecord(value) && field.kind === "variants") {
    const chosen = field.variants[String(value[field.tag])];

    return chosen ? contentStrings(chosen, value) : [];
  }

  return [];
}

/** A string field's words; an article gives one string per heading and paragraph. */
function stringsOfText(field: Field, value: string): Array<string> {
  if (field.kind === "markdown") {
    return value
      .split("\n")
      .map((line) => line.replace(/^#+ /, ""))
      .filter((line) => line.trim() !== "");
  }

  const shown = ["text", "href", "media"].includes(field.kind);

  return shown && value.trim() !== "" ? [value] : [];
}

/** Whether `value` is a plain object. */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
