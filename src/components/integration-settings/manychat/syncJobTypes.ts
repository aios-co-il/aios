import { z } from "zod";
import {
  parseSyncProgress,
  SYNC_JOB_STATUSES,
  type SyncProgress,
} from "./syncProgress";
export type { SyncProgress, SyncResult } from "./syncProgress";

const syncJob = z.object({
  id: z.string(),
  status: z.enum(SYNC_JOB_STATUSES),
  created_at: z.string(),
  error_message: z.string().nullish(),
  started_at: z.string().nullish(),
  completed_at: z.string().nullish(),
  progress: z.unknown().transform(parseSyncProgress),
});
export type SyncJob = z.infer<typeof syncJob>;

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

/** Read database and realtime rows at the same sync-job boundary. */
export function toSyncJob(row: unknown): SyncJob | null {
  const parsed = syncJob.safeParse(row);
  if (!parsed.success) {
    console.warn("[manychat-sync] ignored invalid job row", parsed.error);
    return null;
  }
  return parsed.data;
}
