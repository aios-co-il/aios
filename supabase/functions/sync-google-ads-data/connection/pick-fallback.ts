import type { SyncDb } from "../context.ts";
import { postSearchStream } from "../gaql/search.ts";
import type { SyncTarget } from "../request/table.ts";
import { patchIntegrationSettings } from "../settings-patch.ts";
import type { AdsConnection } from "./resolve.ts";
import { type AdsSession, ensureFreshToken, openSession } from "./session.ts";

/** The smallest read of the account: whether this sign-in may query it. */
const PROBE_QUERY = "SELECT customer.id FROM customer LIMIT 1";

/** Why no connection could be used: the last failed refresh. */
export type RefreshFailure = { needsReauth?: boolean; error?: string };

/**
 * Of a table's unpinned connections, the first that reads its account, which
 * the table is then pinned to so a newer connection cannot take it over. A
 * connection Google rejects (401 after a refresh) is skipped; when none reads
 * the account (a manager not yet found, say) the first one Google accepted is
 * used, else the first that refreshed, so the run records needs_reauth as
 * before. When every refresh failed, the last failure.
 */
export async function pickFallbackSession(
  admin: SyncDb,
  target: SyncTarget,
  fallbacks: Array<AdsConnection>,
): Promise<AdsSession | RefreshFailure> {
  let accepted: AdsSession | null = null;
  let rejected: AdsSession | null = null;
  let refreshError: RefreshFailure = {};
  for (const connection of fallbacks) {
    const session = openSession(admin, connection);
    const refreshed = await ensureFreshToken(session, false);
    if (!refreshed.ok) {
      refreshError = refreshed;
      continue;
    }
    const status = await probeStatus(session, target);
    if (status === 200) {
      await pinTable(admin, target, connection.id);
      return session;
    }
    console.warn(
      `[sync-google-ads] table=${target.table.id} connection=${connection.id} cannot read customer=${target.customerId} (status=${status})`,
    );
    if (status === 401) {
      rejected ??= session;
    } else {
      accepted ??= session;
    }
  }
  return accepted ?? rejected ?? refreshError;
}

/** The HTTP status of the probe query on the table's account. */
async function probeStatus(
  session: AdsSession,
  target: SyncTarget,
): Promise<number> {
  const response = await postSearchStream(
    {
      session,
      customerId: target.customerId,
      loginCustomerId: target.loginCustomerId,
    },
    PROBE_QUERY,
  );
  await response.body?.cancel();
  return response.status;
}

/** Pins the table to the connection that read its account. */
async function pinTable(
  admin: SyncDb,
  target: SyncTarget,
  connectionId: string,
): Promise<void> {
  console.log(
    `[sync-google-ads] table=${target.table.id} pinned to connection=${connectionId}`,
  );
  await patchIntegrationSettings(
    admin,
    target.table.id,
    { integrationId: connectionId },
    target.settings,
  );
  target.settings.integrationId = connectionId;
}
