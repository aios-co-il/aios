import { jsonResponse, type SyncDb } from "../context.ts";
import type { AdsApi } from "../gaql/search.ts";
import type { SyncTarget } from "../request/table.ts";
import { pickFallbackSession, type RefreshFailure } from "./pick-fallback.ts";
import { resolveConnections } from "./resolve.ts";
import { type AdsSession, ensureFreshToken, openSession } from "./session.ts";

/**
 * The table's Google Ads connection with a fresh token, ready to query, or the
 * response for a missing connection or a failed refresh (recorded as failed).
 */
export async function prepareConnection(
  admin: SyncDb,
  target: SyncTarget,
  recordFailure: ((message: string) => Promise<void>) | null,
): Promise<AdsApi | Response> {
  const { pinned, fallbacks } = await resolveConnections(
    admin,
    target.table.tenant_id,
    target.settings,
  );
  if (!pinned && fallbacks.length === 0) {
    await recordFailure?.("Google Ads not connected");
    return jsonResponse({ error: "Google Ads not connected" }, 400);
  }

  let session: AdsSession;
  if (pinned) {
    session = openSession(admin, pinned);
    // Proactive refresh once before any API call.
    const r = await ensureFreshToken(session, false);
    if (!r.ok) {
      return await refreshFailed(r, recordFailure);
    }
  } else {
    const picked = await pickFallbackSession(admin, target, fallbacks);
    if (!("connection" in picked)) {
      return await refreshFailed(picked, recordFailure);
    }
    session = picked;
  }
  return {
    session,
    customerId: target.customerId,
    loginCustomerId: target.loginCustomerId,
  };
}

/** Records a failed token refresh and answers with it. */
async function refreshFailed(
  r: RefreshFailure,
  recordFailure: ((message: string) => Promise<void>) | null,
): Promise<Response> {
  await recordFailure?.(
    r.needsReauth ? "needs_reauth" : `token_refresh_failed: ${r.error}`,
  );
  return jsonResponse(
    {
      error: r.needsReauth ? "needs_reauth" : "token_refresh_failed",
      message: r.needsReauth
        ? "החיבור ל-Google Ads בוטל או פג תוקף. יש לחבר מחדש."
        : "נכשל רענון של ה-token מול Google.",
      details: r.error,
    },
    401,
  );
}
