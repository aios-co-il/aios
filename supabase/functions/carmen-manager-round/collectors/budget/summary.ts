/** The Hebrew line of a budget finding, sent to staff as is. */
import { israelDayAndClock } from "../chat/israel-time.ts";
import type { DayChange } from "./findings.ts";
import { changePct } from "./rules.ts";
import type { BudgetEvent } from "./types.ts";

/** Longest name quoted, so the line stays under the 500 characters a finding holds. */
const NAME_MAX = 60;

const PLATFORM_HE = { meta: "מטא", google: "גוגל" };

/** Who, what, how much and when; asks to confirm when nobody we know did it. */
export function budgetSummary(change: DayChange): string {
  const { account, events, first, last, doer } = change;
  const from = first.from;
  const to = last.to;
  const pct = changePct(from, to);
  const move =
    from === to
      ? `השתנה ל־${amount(furthest(events, from))} וחזר ל־${money(to, last)}`
      : `${to > from ? "עלה" : "ירד"} מ־${amount(from)} ל־${money(to, last)}` +
        (from > 0 ? ` (${Math.abs(pct)}%)` : "");
  const steps = events.length > 1 ? `, ב־${events.length} שינויים` : "";
  const line =
    `${clip(account.clientName)}: התקציב של "${clip(last.objectName)}" ב${PLATFORM_HE[account.platform]} ` +
    `${move}${steps}, ${israelDayAndClock(new Date(last.at))}. ${doneBy(change)}`;
  return doer === "unknown" ? `${line} לוודא שזה אנחנו.` : line;
}

/** The day's budget furthest from the one it started at. */
function furthest(events: Array<BudgetEvent>, from: number): number {
  return events
    .map((event) => event.to)
    .reduce((far, to) =>
      Math.abs(to - from) > Math.abs(far - from) ? to : far,
    );
}

/** Who made the change, naming the change nobody we know made when there is one. */
function doneBy({ events, doer }: DayChange): string {
  if (doer === "aios") {
    return "בוצע דרך AIOS.";
  }
  const names = events
    .map((event) => event.actorName)
    .filter((name): name is string => !!name);
  const who = [...new Set(names)].slice(0, 2).map(clip).join(", ");
  if (doer === "team") {
    return `ביצוע: ${who || "הצוות"}.`;
  }
  return who ? `ביצוע: ${who}, לא מזוהה כמישהו מהצוות.` : "בוצע בלי שם של אדם.";
}

/** "150". */
function amount(value: number): string {
  return value.toLocaleString("en-US", { maximumFractionDigits: 2 });
}

/** "150 ILS ליום", or "in total" for a lifetime budget. */
function money(value: number, event: BudgetEvent): string {
  return `${amount(value)} ${event.currency} ${event.lifetime ? "סך הכול" : "ליום"}`;
}

/** A name cut to NAME_MAX. */
function clip(name: string): string {
  return name.length > NAME_MAX ? `${name.slice(0, NAME_MAX - 1)}…` : name;
}
