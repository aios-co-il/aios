/**
 * The client card entries the collector compares a window with: a person's
 * entry covers the messages sent before it, and today's entries (any source) are what a digest must not repeat.
 * A contact this flow wrote from a group message is not a person's update.
 * The card is one per client, shared by every tenant that reaches the
 * client's agency, so entries are read by client, whoever wrote them.
 */
import {
  jerusalemDayStartIso,
  jerusalemYmd,
} from "../../../_shared/calendarTimeZone.ts";
import {
  clientCardSourceCanCountAsContact,
  type ClientUpdateType,
} from "../../../_shared/client-card/sources.ts";
import { isGroupContactRef } from "../../../_shared/manager-round/card-contact.ts";
import type { DbClient } from "../../../_shared/supabase-clients.ts";
import { throwIf } from "../../../_shared/manager-round/db-error.ts";

/** At most this many entries are compared per run; reaching it is logged. */
export const CARD_ENTRY_LIMIT = 2_000;

/**
 * A campaigner may write the week on the card before sending it to the group.
 * Short of a week, so last week's entry never covers this week's update.
 */
export const WEEKLY_UPDATE_DAYS = 3;
const WEEKLY_UPDATE: ClientUpdateType = "weekly_update";
const DAY_MS = 86_400_000;

export type CardEntry = {
  client_id: string;
  created_at: string;
  source: string;
  source_ref: string | null;
  update_type: string | null;
  content: string;
};

/**
 * Entries of these clients since `since`, by any tenant. The ids come from
 * the tenant-scoped digest function and the tenant's own findings, so the
 * client list is the tenant scope; a filter on the writer's tenant would
 * hide what a partner tenant's campaigner wrote on a shared client's card.
 */
export async function loadCardEntries(
  db: DbClient,
  query: { clientIds: Array<string>; since: Date },
): Promise<Array<CardEntry>> {
  if (!query.clientIds.length) {
    return [];
  }
  const { data, error } = await db
    .from("client_updates")
    .select("client_id, created_at, source, source_ref, update_type, content")
    .in("client_id", query.clientIds)
    .gte("created_at", query.since.toISOString())
    .order("created_at", { ascending: false })
    .limit(CARD_ENTRY_LIMIT);
  throwIf(error, "client_updates");
  const entries = data ?? [];
  if (entries.length === CARD_ENTRY_LIMIT) {
    // The oldest entries were cut: a window may look uncovered, or a known item new.
    console.warn(
      `[carmen-manager-round] group updates: ${CARD_ENTRY_LIMIT} card entries read for ${query.clientIds.length} clients since ${query.since.toISOString()}; older ones were not compared`,
    );
  }
  return entries;
}

/**
 * When a person last updated the client's card (epoch ms, -Infinity when
 * nobody did): an entry they wrote, or one Carmen wrote because they asked her to (carmen_confirmed,
 * attributed to them). These are the sources that may count as contact,
 * minus the contacts an approved group draft wrote: approving one draft
 * must not make the next window or another live draft look covered.
 */
export function lastHumanUpdate(
  entries: Array<CardEntry>,
  clientId: string,
): number {
  const times = entries
    .filter(
      (entry) =>
        entry.client_id === clientId &&
        clientCardSourceCanCountAsContact(entry.source) &&
        !isGroupContactRef(entry.source_ref),
    )
    .map((entry) => Date.parse(entry.created_at));
  return Math.max(...times);
}

/**
 * True when a person put a weekly update on the client's card from
 * WEEKLY_UPDATE_DAYS before `at` on, so the group's weekly update is not news.
 */
export function weeklyUpdateSince(
  entries: Array<CardEntry>,
  clientId: string,
  at: string,
): boolean {
  const since = Date.parse(at) - WEEKLY_UPDATE_DAYS * DAY_MS;
  return entries.some(
    (entry) =>
      entry.client_id === clientId &&
      entry.update_type === WEEKLY_UPDATE &&
      clientCardSourceCanCountAsContact(entry.source) &&
      Date.parse(entry.created_at) >= since,
  );
}

/** The client's entries of the Israel day of `now`. */
export function todaysEntries(
  entries: Array<CardEntry>,
  clientId: string,
  now: Date,
): Array<CardEntry> {
  const start = Date.parse(jerusalemDayStartIso(jerusalemYmd(now)));
  return entries.filter(
    (entry) =>
      entry.client_id === clientId && Date.parse(entry.created_at) >= start,
  );
}

/** Start of the Israel day of `now`. */
export function startOfToday(now: Date): Date {
  return new Date(jerusalemDayStartIso(jerusalemYmd(now)));
}
