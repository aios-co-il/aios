/** Google event times as the task's local Asia/Jerusalem date and time. */

/** A UTC ISO time as Jerusalem date (YYYY-MM-DD), time (HH:MM:SS) and minutes since epoch. */
export function toJerusalemDateTime(iso: string): {
  date: string;
  time: string;
  minutes: number;
} {
  const d = new Date(iso);
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jerusalem",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
  const parts = Object.fromEntries(
    fmt.formatToParts(d).map((p) => [p.type, p.value]),
  );
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    time: `${parts.hour}:${parts.minute}:${parts.second}`,
    minutes: d.getTime() / 60000,
  };
}
