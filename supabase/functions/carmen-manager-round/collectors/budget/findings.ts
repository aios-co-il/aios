/**
 * Turns the changes in the window into findings: one per budget and Israel
 * day, comparing the day's first budget with its last, so a change made in
 * steps counts whole.
 */
import { jerusalemYmd } from "../../../_shared/calendarTimeZone.ts";
import type { FindingCandidate } from "../types.ts";
import {
  type BudgetRules,
  changePct,
  isLargeChange,
  isSharpIncrease,
} from "./rules.ts";
import { budgetSummary } from "./summary.ts";
import type {
  AccountHistory,
  BudgetAccount,
  BudgetEvent,
  Doer,
} from "./types.ts";

/** A budget's changes on one day, oldest first, and who made them. */
export type DayChange = {
  account: BudgetAccount;
  events: Array<BudgetEvent>;
  first: BudgetEvent;
  last: BudgetEvent;
  /** Unknown when any of the changes is. */
  doer: Doer;
  /** Platform keys of the people nobody knows; a dismissal of the finding makes them known. */
  unknownActors: Array<string>;
};

/** The findings of the changes since `windowStart`. */
export function budgetFindings(
  histories: ReadonlyArray<AccountHistory>,
  opts: {
    windowStart: Date;
    rules: BudgetRules;
    doerOf: (event: BudgetEvent) => Doer;
  },
): Array<FindingCandidate> {
  return histories.flatMap(({ account, events }) =>
    byBudgetAndDay(events, opts.windowStart).flatMap((day) => {
      const change = dayChange(account, day, opts.doerOf);
      return isUnusual(change, opts.rules) ? [candidate(change)] : [];
    }),
  );
}

/** Changes since `windowStart` in groups of one budget and one Israel day. */
function byBudgetAndDay(
  events: ReadonlyArray<BudgetEvent>,
  windowStart: Date,
): Array<Array<BudgetEvent>> {
  const groups = new Map<string, Array<BudgetEvent>>();
  for (const event of events) {
    if (event.at < windowStart.toISOString() || event.from === event.to) {
      continue;
    }
    const key = `${event.objectId}:${jerusalemYmd(new Date(event.at))}`;
    groups.set(key, [...(groups.get(key) ?? []), event]);
  }
  return [...groups.values()];
}

/** One group as a day's change. */
function dayChange(
  account: BudgetAccount,
  group: Array<BudgetEvent>,
  doerOf: (event: BudgetEvent) => Doer,
): DayChange {
  const events = group.toSorted((a, b) => a.at.localeCompare(b.at));
  const doers = events.map(doerOf);
  return {
    account,
    events,
    first: events[0],
    last: events[events.length - 1],
    doer:
      (["unknown", "team"] as const).find((doer) => doers.includes(doer)) ??
      "aios",
    unknownActors: [
      ...new Set(
        events.flatMap((event, i) =>
          doers[i] === "unknown" ? (event.actorKey ?? []) : [],
        ),
      ),
    ],
  };
}

/** Any change by someone we do not know, and a large one by anyone. */
function isUnusual(change: DayChange, rules: BudgetRules): boolean {
  return (
    change.doer === "unknown" ||
    isLargeChange(change.first.from, change.last.to, rules)
  );
}

/** The day's change as a finding of its client. */
function candidate(change: DayChange): FindingCandidate {
  const { account, events, first, last, doer } = change;
  const day = jerusalemYmd(new Date(last.at));
  const urgent = doer === "unknown" || isSharpIncrease(first.from, last.to);
  return {
    kind: "budget_change",
    fingerprint: `${account.key}:${last.objectId}:${day}`,
    severity: urgent ? "critical" : "warning",
    client_id: account.clientId,
    agency_id: null,
    source_event_at: last.at,
    summary_he: budgetSummary(change),
    evidence: {
      platform: account.platform,
      account_id: account.accountId,
      object_id: last.objectId,
      object_name: last.objectName,
      from: first.from,
      to: last.to,
      change_pct: changePct(first.from, last.to),
      currency: last.currency,
      lifetime: last.lifetime,
      changes: events.length,
      doer,
      changed_by: [...new Set(events.map((e) => e.actorName))],
      via: [...new Set(events.map((e) => e.via))],
      unknown_actors: change.unknownActors,
    },
    owner_user_id: null,
  };
}
