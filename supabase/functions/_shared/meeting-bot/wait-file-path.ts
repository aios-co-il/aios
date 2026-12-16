// Poll zoom_recordings.file_path while meeting-bot-store-video copies Recall media.
import type { DbClient } from "../supabase-clients.ts";

function defaultTimeoutMs(): number {
  const fromEnv = Number(Deno.env.get("MEETING_BOT_FILE_PATH_WAIT_MS"));
  if (Number.isFinite(fromEnv) && fromEnv > 0) {
    return fromEnv;
  }
  return 2 * 60 * 1000;
}
const DEFAULT_POLL_MS = 2_000;

export interface WaitFilePathOpts {
  timeoutMs?: number;
  pollMs?: number;
  sleep?: (ms: number) => Promise<void>;
  now?: () => number;
}

/** The stored path when the copy finishes in time; null when the wait times out. */
export async function waitForRecordingFilePath(
  admin: DbClient,
  tenantId: string,
  recordingId: string,
  opts?: WaitFilePathOpts,
): Promise<string | null> {
  const timeoutMs = opts?.timeoutMs ?? defaultTimeoutMs();
  const pollMs = opts?.pollMs ?? DEFAULT_POLL_MS;
  const sleep =
    opts?.sleep ??
    ((ms: number) => new Promise((resolve) => setTimeout(resolve, ms)));
  const now = opts?.now ?? Date.now;
  const deadline = now() + timeoutMs;

  while (now() < deadline) {
    const { data, error } = await admin
      .from("zoom_recordings")
      .select("file_path")
      .eq("tenant_id", tenantId)
      .eq("id", recordingId)
      .maybeSingle();
    if (error) {
      throw new Error(`load file_path failed: ${error.message}`);
    }
    const path = data?.file_path;
    if (typeof path === "string" && path.trim()) {
      return path;
    }
    if (now() + pollMs >= deadline) {
      break;
    }
    await sleep(pollMs);
  }
  return null;
}
