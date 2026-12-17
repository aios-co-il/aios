/** Normalize optional date form input to DB null (empty string clears the field). */
export function normalizeOptionalClientDate(
  value: string | null | undefined,
): string | null {
  if (value == null) {
    return null;
  }
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}
