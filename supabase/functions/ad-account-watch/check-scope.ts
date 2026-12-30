/** Reads a scope's ad accounts and stores what changed since the last run. */
import { resolveMetaReportToken } from "../_shared/meta-report-token.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import { loadWatchedAccounts, type WatchedAccount } from "./accounts.ts";
import { type Incident, nextIncident } from "./incident.ts";
import { type AccountReading, readProblems } from "./read-problems.ts";
import type { WatchScope } from "./scopes.ts";

/** An incident with a message waiting to be sent. */
export type WaitingIncident = Incident & {
  ad_account_id: string;
  clientName: string;
};

export type ScopeCheck = {
  scope: WatchScope;
  accounts: number;
  unread: number;
  waiting: Array<WaitingIncident>;
};

const INCIDENT_COLUMNS =
  "ad_account_id, problem, opened_at, closed_at, pending, notified_at, reminded_at";

/** The scope's check; throws when its accounts or rows cannot be read or stored. */
export async function checkScope(input: {
  db: Pick<DbClient, "from">;
  fetchImpl: typeof fetch;
  scope: WatchScope;
  now: Date;
}): Promise<ScopeCheck> {
  const { db, scope, now } = input;
  const accounts = await loadWatchedAccounts(db, scope);
  if (!accounts.length) {
    return { scope, accounts: 0, unread: 0, waiting: [] };
  }
  const ids = accounts.map((account) => account.adAccountId);
  const readings = await readAll(input, accounts);
  const { data, error } = await db
    .from("ad_account_watch_incidents")
    .select(INCIDENT_COLUMNS)
    .eq("tenant_id", scope.tenant_id)
    .in("ad_account_id", ids);
  if (error) {
    throw new Error(`incidents read failed: ${error.message}`);
  }
  const incidents = new Map<string, Incident>(
    (data ?? []).map(({ ad_account_id, ...incident }) => [
      ad_account_id,
      incident,
    ]),
  );

  const changed = readings.flatMap(({ adAccountId, problem }) => {
    const next = nextIncident(incidents.get(adAccountId) ?? null, problem, now);
    if (!next) {
      return [];
    }
    incidents.set(adAccountId, next);
    return [{ ...next, ad_account_id: adAccountId }];
  });
  if (changed.length) {
    const { error: writeError } = await db
      .from("ad_account_watch_incidents")
      .upsert(
        changed.map((row) => ({
          ...row,
          tenant_id: scope.tenant_id,
          updated_at: now.toISOString(),
        })),
        { onConflict: "tenant_id,ad_account_id" },
      );
    if (writeError) {
      throw new Error(`incidents write failed: ${writeError.message}`);
    }
  }

  return {
    scope,
    accounts: accounts.length,
    unread: accounts.length - readings.length,
    waiting: accounts.flatMap(({ adAccountId, clientName }) => {
      const incident = incidents.get(adAccountId);
      return incident?.pending
        ? [{ ...incident, ad_account_id: adAccountId, clientName }]
        : [];
    }),
  };
}

/** Reads the accounts with each one's own Meta connection. */
async function readAll(
  input: {
    db: Pick<DbClient, "from">;
    fetchImpl: typeof fetch;
    scope: WatchScope;
  },
  accounts: Array<WatchedAccount>,
): Promise<Array<AccountReading>> {
  const idsByToken = new Map<string, Array<string>>();
  for (const [integrationId, group] of Map.groupBy(
    accounts,
    (account) => account.integrationId,
  )) {
    const token = await resolveMetaReportToken(input.db, {
      tenantId: input.scope.tenant_id,
      integrationId,
    });
    if (!token) {
      console.error(
        "[ad-account-watch] no Meta token",
        input.scope.id,
        group.length,
      );
      continue;
    }
    idsByToken.set(token, [
      ...(idsByToken.get(token) ?? []),
      ...group.map((account) => account.adAccountId),
    ]);
  }
  const readings: Array<AccountReading> = [];
  for (const [token, ids] of idsByToken) {
    readings.push(...(await readProblems(input.fetchImpl, token, ids)));
  }
  return readings;
}
