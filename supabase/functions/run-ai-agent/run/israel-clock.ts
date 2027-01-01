const TIME_ZONE = "Asia/Jerusalem";

/**
 * The present time as the prompts state it: Israel's clock, the same moment in UTC, and today's
 * gap between them. Without the gap the model took off summer's three hours in winter, and a
 * reminder for "one minute from now" was saved an hour in the past.
 */
export function israelClock(now: Date): string {
  const time = now.toLocaleTimeString("he-IL", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: TIME_ZONE,
  });
  const gap = new Intl.DateTimeFormat("en-US", {
    timeZone: TIME_ZONE,
    timeZoneName: "shortOffset",
  })
    .formatToParts(now)
    .find((part) => part.type === "timeZoneName")
    ?.value.replace("GMT", "UTC");
  const utc = `${now.toISOString().slice(0, 16)}Z`;
  return `${time} (באותו רגע ב-UTC: ${utc}. שעון ישראל היום הוא ${gap})`;
}
