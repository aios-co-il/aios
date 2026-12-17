/** Read an error-like object's message without assuming a catch value's type. */
export function readErrorMessage(value: unknown): string | undefined {
  if (typeof value !== "object" || value === null || !("message" in value)) {
    return undefined;
  }
  return value.message == null ? undefined : String(value.message);
}
