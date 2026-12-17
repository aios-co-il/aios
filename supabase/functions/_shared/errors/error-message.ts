/** Extract a readable error message consistently across edge functions and the UI. */
export function getErrorMessage(
  value: unknown,
  fallback = "Unknown error",
): string {
  if (typeof value === "string") {
    return value;
  }

  if (
    value !== null &&
    typeof value === "object" &&
    "message" in value &&
    typeof value.message === "string"
  ) {
    return value.message;
  }

  return fallback;
}
