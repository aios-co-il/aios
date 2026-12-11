/** Reading loose values in asset rows. Plain TypeScript; the browser and the agent share it. */

/** The value as a plain object, or an empty one. */
export function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

/** The value trimmed and cut to max characters when it is a string, else an empty string. */
export function str(value: unknown, max = 300) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}
