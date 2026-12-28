/** The Graph account id with its act_ prefix (rows may hold the bare number). */
export function adAccountIdOf(raw: unknown): string | null {
  if (!raw) {
    return null;
  }
  return String(raw).startsWith("act_") ? (raw as string) : `act_${raw}`;
}
