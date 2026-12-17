/** Text normalization for approved JSON fields written to text columns. */
export function inputText(value: unknown): string | undefined {
  if (value === null || value === undefined) {
    return undefined;
  }
  if (typeof value === "object") {
    return JSON.stringify(value);
  }
  return String(value);
}

/** Keep the previous truthy default, serializing a structured value as JSON. */
export function textOr<T>(value: unknown, fallback: T): string | T {
  return value ? inputText(value) || fallback : fallback;
}

/** Require a stored JSON value before writing a required text column. */
export function requiredText(value: unknown, field: string): string {
  const text = inputText(value);
  if (text === undefined) {
    throw new Error(`${field} required`);
  }
  return text;
}
