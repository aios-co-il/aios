import { jsonResponse, type SyncDb } from "../context.ts";
import type { AdsApi } from "../gaql/search.ts";
import type { SyncTarget } from "../request/table.ts";
import { resolveConnection } from "./resolve.ts";
import { ensureFreshToken, openSession } from "./session.ts";

/**
 * The table's Google Ads connection with a fresh token, ready to query, or the
 * response for a missing connection or a failed refresh (recorded as failed).
 */
export async function prepareConnection(
  admin: SyncDb,
  target: SyncTarget,
  recordFailure: ((message: string) => Promise<void>) | null,
): Promise<AdsApi | Response> {
  const connection = await resolveConnection(
    admin,
    target.table.tenant_id,
    target.settings,
  );
  if (!connection?.api_key) {
    await recordFailure?.("Google Ads not connected");
    return jsonResponse({ error: "Google Ads not connected" }, 400);
  }

  const session = openSession(admin, connection);
  // Proactive refresh once before any API call.
  const r = await ensureFreshToken(session, false);
  if (!r.ok) {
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
  return {
    session,
    customerId: target.customerId,
    loginCustomerId: target.loginCustomerId,
  };
}
