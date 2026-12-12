/** What one call to sync-facebook-ecommerce answered. */
export type SyncAnswer = {
  ok: boolean;
  status: number;
  /** The sync's JSON answer ({} when it sent none), spread into the results as is. */
  body: Record<string, unknown>;
};

/** Posts one table window to sync-facebook-ecommerce as the internal cron. */
export type PostSync = (
  payload: Record<string, unknown>,
) => Promise<SyncAnswer>;

/** The poster that calls this project's sync-facebook-ecommerce with the service key. */
export function postSyncFor(supabaseUrl: string, serviceKey: string): PostSync {
  return async function postSync(payload) {
    const res = await fetch(
      `${supabaseUrl}/functions/v1/sync-facebook-ecommerce`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${serviceKey}`,
          "x-cron-internal": "true",
        },
        body: JSON.stringify({ ...payload, _internal_cron: true }),
      },
    );
    const responseBody = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, body: responseBody };
  };
}
