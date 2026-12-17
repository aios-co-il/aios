/**
 * An explicit window can end in the past (an older 30-day piece), so the
 * marker only moves forward.
 */
export function latestInsightsUntil(
  settings: { last_insights_until?: unknown },
  untilStr: string,
): string {
  const previous = settings.last_insights_until;
  return typeof previous === "string" && previous > untilStr
    ? previous
    : untilStr;
}
