/* eslint-disable @typescript-eslint/no-explicit-any */

/** Each client's latest call update, and whether that data could be read. */
export type LatestClientCalls = {
  latestCallByClient: Map<string, any>;
  clientCallDataAvailable: boolean;
};

/**
 * The clients' latest call updates. Client-call freshness and alerts are
 * additive signals: when their schema is not deployed yet the pulse must
 * still be computed and delivered.
 */
export async function loadLatestClientCalls(
  supabase: any,
  clientIds: Array<string>,
): Promise<LatestClientCalls> {
  const callUpdateResult = clientIds.length
    ? await supabase.rpc("get_latest_client_call_updates", {
        p_client_ids: clientIds,
      })
    : { data: [], error: null };
  if (callUpdateResult.error) {
    console.warn(
      "[campaign-pulse] client call lookup unavailable",
      callUpdateResult.error.message,
    );
  }
  const clientCallDataAvailable = !callUpdateResult.error;
  const latestCallByClient = new Map<string, any>();
  for (const update of callUpdateResult.data || []) {
    latestCallByClient.set(update.client_id, update);
  }
  return { latestCallByClient, clientCallDataAvailable };
}
