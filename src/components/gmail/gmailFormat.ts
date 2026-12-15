import { addDays } from "date-fns";
import type { DateRange } from "react-day-picker";

/** The address inside "Name <address>", or the whole string. */
export function extractEmail(str: string): string {
  return str.match(/<(.+?)>/)?.[1] || str;
}

/** The display name of "Name <address>", without quotes, or the whole string. */
export function extractName(str: string): string {
  return str.replace(/<.+?>/, "").trim().replace(/"/g, "") || str;
}

/** Day, month and time of a message, in Hebrew format. */
export function formatTime(dateStr: string): string {
  const d = new Date(dateStr);
  const day = d.toLocaleDateString("he-IL", {
    day: "2-digit",
    month: "2-digit",
  });
  const time = d.toLocaleTimeString("he-IL", {
    hour: "2-digit",
    minute: "2-digit",
  });
  return `${day} ${time}`;
}

/** Gmail's after/before search for a full date range; `before` is exclusive, so it is the day after. */
export function buildDateQuery(range: DateRange | undefined): string {
  if (!range?.from || !range?.to) {
    return "";
  }

  const from = range.from;
  const toExclusive = addDays(range.to, 1);

  const fy = from.getFullYear();
  const fm = from.getMonth() + 1;
  const fd = from.getDate();

  const ty = toExclusive.getFullYear();
  const tm = toExclusive.getMonth() + 1;
  const td = toExclusive.getDate();

  return `after:${fy}/${fm}/${fd} before:${ty}/${tm}/${td}`;
}
