/** The sync request body, with its defaults. */
export type SyncRequest = {
  table_id?: string;
  operational_only: boolean;
  start_date?: string;
  end_date?: string;
  scheduled_history_from?: string;
  scheduled_synced_through?: string;
  scheduled_lookback_on?: string;
  update_last_sync: boolean;
  history_backfill: boolean;
};

/** Reads the JSON body; a body that is not JSON throws (answered 500). */
export async function readSyncRequest(req: Request): Promise<SyncRequest> {
  const {
    table_id,
    operational_only = false,
    start_date,
    end_date,
    scheduled_history_from,
    scheduled_synced_through,
    scheduled_lookback_on,
    update_last_sync = true,
    history_backfill = false,
  } = await req.json();
  return {
    table_id,
    operational_only,
    start_date,
    end_date,
    scheduled_history_from,
    scheduled_synced_through,
    scheduled_lookback_on,
    update_last_sync,
    history_backfill,
  };
}
