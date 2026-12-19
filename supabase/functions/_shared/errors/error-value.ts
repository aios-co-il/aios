/** Preserve the message-or-value behavior when a caught value has unknown shape. */
export function errorMessageOr(value: unknown): unknown {
  if (
    value !== null &&
    (typeof value === "object" || typeof value === "function") &&
    "message" in value
  ) {
    return value.message ?? value;
  }

  return value;
}
