/**
 * Budget collector: compares the budget changes of the last days in the
 * tenant's Meta and Google ad accounts, as the platforms' own histories tell
 * them, and raises a finding for a change that is unusually large or that
 * nobody we know made. Read only: it never changes a budget. It sees changes
 * to an existing budget, not a new or resumed campaign.
 * fixtures.budget replaces the account reads in a dry run outside Production.
 */
import {
  jerusalemDayStartIso,
  jerusalemYmd,
  shiftYmd,
} from "../../../_shared/calendarTimeZone.ts";
import { defaultFetch } from "../../../_shared/reconcile/http.ts";
import { asRecord } from "../../../_shared/reconcile/json.ts";
import type { Collector, CollectorContext, CollectorResult } from "../types.ts";
import { listBudgetAccounts } from "./accounts.ts";
import { isLogged, loadLoggedChanges } from "./aios-log.ts";
import { withoutClosed } from "./closed.ts";
import { budgetFindings } from "./findings.ts";
import { type HistoryDeps, readHistories } from "./histories.ts";
import { budgetRules } from "./rules.ts";
import {
  isMember,
  knownPeople,
  loadConfirmedPeople,
  loadMemberKeys,
} from "./team.ts";
import type { AccountHistory, BudgetAccount } from "./types.ts";

/** Israel days before today still checked, so a change before Shabbat waits for Sunday. */
const WINDOW_DAYS = 3;

/**
 * How far back the histories are read to learn who works for us. Google refuses a start 30
 * days before the account's own date, which can be a day ahead of UTC.
 */
const HISTORY_DAYS = 28;

const DAY_MS = 86_400_000;

/** The collector over the platforms `deps` reaches. */
export function createBudgetCollector(deps: HistoryDeps): Collector {
  return {
    id: "budget",
    kinds: ["budget_change"],
    detectorVersion: "1",
    schedule: { cron: "40 8-20/2 * * *" },
    collect: (ctx) => collectBudget(ctx, deps),
  };
}

export const budgetCollector = createBudgetCollector({
  fetch: defaultFetch,
  googleEnv: () => ({
    developerToken: Deno.env.get("GOOGLE_ADS_DEVELOPER_TOKEN") ?? "",
    clientId: Deno.env.get("GOOGLE_CLIENT_ID") ?? "",
    clientSecret: Deno.env.get("GOOGLE_CLIENT_SECRET") ?? "",
  }),
});

/** Every account is read, also in a run for one client: who works for us shows only across them. */
async function collectBudget(
  ctx: CollectorContext,
  deps: HistoryDeps,
): Promise<CollectorResult> {
  const today = jerusalemYmd(ctx.now);
  const windowStart = new Date(
    jerusalemDayStartIso(shiftYmd(today, -WINDOW_DAYS)),
  );
  const stored = asRecord(ctx.watermark);
  const { read, unread } = await loadHistories(ctx, stored.unread, deps);
  const [rules, members, confirmed, log] = await Promise.all([
    ctx.loadRules(),
    loadMemberKeys(ctx.db, ctx.tenantId),
    loadConfirmedPeople(ctx.db, ctx.tenantId, ctx.now),
    loadLoggedChanges(ctx.db, ctx.tenantId, windowStart),
  ]);
  const known = {
    ...confirmed,
    ...knownPeople(stored.known, read, windowStart, ctx.now),
  };
  const findings = budgetFindings(read, {
    windowStart,
    rules: budgetRules(rules),
    doerOf: (event) => {
      if (isLogged(event, log)) {
        return "aios";
      }
      const isOurs =
        (event.actorKey ?? "") in known || isMember(event, members);
      return isOurs ? "team" : "unknown";
    },
  }).filter((c) => !ctx.clientIds || ctx.clientIds.includes(c.client_id ?? ""));
  return {
    candidates: await withoutClosed(ctx, findings, windowStart),
    watermark: { known, unread: unread.map((account) => account.key) },
    coverage: { complete: true, clientIds: coveredClients(ctx, read, unread) },
    ...(unread.length
      ? { note: `לא נקראו ${unread.length} חשבונות מודעות` }
      : {}),
  };
}

/** The fixture histories, else a read of every account, those the last run missed first. */
async function loadHistories(
  ctx: CollectorContext,
  missed: unknown,
  deps: HistoryDeps,
): Promise<{ read: Array<AccountHistory>; unread: Array<BudgetAccount> }> {
  const fixture = asRecord(ctx.fixtures).budget;
  if (Array.isArray(fixture)) {
    return { read: fixture as Array<AccountHistory>, unread: [] };
  }
  const first = new Set(Array.isArray(missed) ? missed : []);
  const accounts = await listBudgetAccounts(ctx.db, ctx.tenantId);
  const ordered = accounts.toSorted(
    (a, b) => Number(first.has(b.key)) - Number(first.has(a.key)),
  );
  const since = new Date(ctx.now.getTime() - HISTORY_DAYS * DAY_MS);
  return readHistories(ctx, ordered, since, deps);
}

/** Clients whose accounts were all read; null (every client) when nothing was missed. */
function coveredClients(
  ctx: CollectorContext,
  read: Array<AccountHistory>,
  unread: Array<BudgetAccount>,
): Array<string> | null {
  if (!unread.length) {
    return ctx.clientIds;
  }
  const missed = new Set(unread.map((account) => account.clientId));
  const covered = read
    .map(({ account }) => account.clientId)
    .filter(
      (id) => !missed.has(id) && (!ctx.clientIds || ctx.clientIds.includes(id)),
    );
  return [...new Set(covered)];
}
