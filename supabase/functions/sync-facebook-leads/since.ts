/** The sync's lower bound in unix seconds: since_date, else `days` back, else 30 days back. */
export function sinceSeconds(sinceDate: unknown, days: unknown): number {
  if (sinceDate) {
    return Math.floor(new Date(sinceDate as string).getTime() / 1000);
  }
  if (days && Number.isFinite(days)) {
    return Math.floor((Date.now() - Number(days) * 24 * 60 * 60 * 1000) / 1000);
  }
  return Math.floor((Date.now() - 30 * 24 * 60 * 60 * 1000) / 1000);
}
