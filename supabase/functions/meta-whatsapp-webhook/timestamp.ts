// Cloud API timestamps are epoch seconds as strings.

/** The event time as ISO; now when the value is missing or not a time. */
export function timestampIso(value: unknown): string {
  const seconds = Number(value);
  if (!Number.isFinite(seconds) || seconds <= 0) {
    return new Date().toISOString();
  }
  return new Date(seconds * 1000).toISOString();
}
