/** Reads the change history of the tenant's ad accounts within the round's time. */
import {
  type GoogleEnv,
  resolveGoogleAuth,
} from "../../../_shared/reconcile/google-auth.ts";
import {
  type GoogleAuth,
  googleCustomerId,
} from "../../../_shared/reconcile/google-api.ts";
import { CallBudget } from "../../../_shared/reconcile/budget.ts";
import {
  ReconcileSourceError,
  redactedMessage,
} from "../../../_shared/reconcile/errors.ts";
import type { FetchLike } from "../../../_shared/reconcile/http.ts";
import { resolveMetaReportToken } from "../../../_shared/meta-report-token.ts";
import type { CollectorContext } from "../types.ts";
import { readGoogleBudgetEvents } from "./google.ts";
import { readMetaBudgetEvents } from "./meta.ts";
import type { AccountHistory, BudgetAccount, BudgetEvent } from "./types.ts";

/** What the reads need from outside, replaced in tests. */
export type HistoryDeps = { fetch: FetchLike; googleEnv: () => GoogleEnv };

/** Accounts read at the same time. */
const CONCURRENCY = 6;

/** Time one platform request may take, and the least left to start an account. */
const REQUEST_MS = 8_000;
const MIN_ACCOUNT_MS = 12_000;

/** Platform calls one run may make; an account takes one to three. */
const MAX_CALLS = 600;

/** Every account's history since `since`, and the accounts that could not be read. */
export async function readHistories(
  ctx: CollectorContext,
  accounts: ReadonlyArray<BudgetAccount>,
  since: Date,
  deps: HistoryDeps,
): Promise<{ read: Array<AccountHistory>; unread: Array<BudgetAccount> }> {
  const read: Array<AccountHistory> = [];
  const unread: Array<BudgetAccount> = [];
  const readOne = accountReader(ctx, since, deps);
  const queue = [...accounts];
  async function worker(): Promise<void> {
    for (let account = queue.shift(); account; account = queue.shift()) {
      if (!ctx.budget.hasTime(MIN_ACCOUNT_MS)) {
        unread.push(account);
        continue;
      }
      try {
        read.push({ account, events: await readOne(account) });
      } catch (error) {
        console.error(
          `[budget] tenant ${ctx.tenantId} ${account.key}: ${redactedMessage(error)}`,
        );
        unread.push(account);
      }
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  return { read, unread };
}

/** Reads one account; accounts on the same connection share its token. */
function accountReader(
  ctx: CollectorContext,
  since: Date,
  deps: HistoryDeps,
): (account: BudgetAccount) => Promise<Array<BudgetEvent>> {
  function fetch(url: string, init?: RequestInit): Promise<Response> {
    return deps.fetch(url, {
      ...init,
      signal: AbortSignal.timeout(REQUEST_MS),
    });
  }
  const opts = { budget: new CallBudget(MAX_CALLS), fetch };
  const metaTokens = new Map<string, Promise<string | null>>();
  const googleAuths = new Map<string, Promise<GoogleAuth>>();
  return async ({ platform, accountId, table }) => {
    const settings = table.integration_settings ?? {};
    const pinned = settings.integration_id ?? settings.integrationId;
    const connection = pinned ? String(pinned) : null;
    if (platform === "meta") {
      const token = await once(metaTokens, connection ?? "", () =>
        resolveMetaReportToken(ctx.db, {
          tenantId: ctx.tenantId,
          integrationId: connection,
        }),
      );
      if (!token) {
        throw new ReconcileSourceError("auth", "no active Meta connection");
      }
      return readMetaBudgetEvents(accountId, token, since, opts);
    }
    const key = `${connection}:${settings.data_source}`;
    const auth = await once(googleAuths, key, () =>
      resolveGoogleAuth(ctx.db, table, deps.googleEnv(), opts.budget, fetch),
    );
    const loginCustomerId = googleCustomerId(settings.manager_id) ?? accountId;
    const range = { since, now: ctx.now };
    return readGoogleBudgetEvents(
      { ...auth, loginCustomerId },
      accountId,
      range,
      opts,
    );
  };
}

/** The value kept under `key`, made on its first use. */
function once<T>(
  cache: Map<string, Promise<T>>,
  key: string,
  make: () => Promise<T>,
): Promise<T> {
  const value = cache.get(key) ?? make();
  cache.set(key, value);
  return value;
}
