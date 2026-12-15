/** Loose JSON helpers for webhook bodies and stored configuration. */

/** The value when it is a plain object, else an empty one. */
export const asRecord = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

/** The object's string, number and boolean entries, as strings. */
export const stringRecord = (value: unknown): Record<string, string> =>
  Object.fromEntries(
    Object.entries(asRecord(value))
      .filter(
        ([, item]) =>
          item != null && ["string", "number", "boolean"].includes(typeof item),
      )
      .map(([key, item]) => [key, String(item)]),
  );
