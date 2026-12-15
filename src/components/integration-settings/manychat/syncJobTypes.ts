/** One lead's outcome in a ManyChat sync job. */
export interface SyncResult {
  leadId: string;
  leadName?: string;
  success: boolean;
  error?: string;
  subscriberId?: string;
  skipped?: boolean;
}

/** The `progress` JSON of a `sync_jobs` row. */
export interface SyncProgress {
  processed: number;
  failed: number;
  remaining: number;
  conflicts: number;
  total: number;
  results: Array<SyncResult>;
}

/** A `manychat_sync` row of `sync_jobs`. */
export interface SyncJob {
  id: string;
  status: "pending" | "running" | "completed" | "stopped" | "failed";
  progress: SyncProgress;
  error_message?: string;
  created_at: string;
  started_at?: string;
  completed_at?: string;
}

/** The tag a sync adds when none is chosen ("new lead"). */
export const DEFAULT_TAG_ID = "79380109";

/** Progress of a job that has not reported any. */
export function emptyProgress(): SyncProgress {
  return {
    processed: 0,
    failed: 0,
    remaining: 0,
    conflicts: 0,
    total: 0,
    results: [],
  };
}

/** A sync_jobs row with its progress filled in. */
export function toSyncJob(row: { progress?: unknown }): SyncJob {
  return {
    ...row,
    progress: (row.progress as SyncProgress | null) || emptyProgress(),
  } as SyncJob;
}
