// The picture of a scheduled report: a render-worker report_shot run of its
// share link, waited for until the worker invocation's deadline, then a
// signed URL of the stored JPEG that the WhatsApp line fetches.
import type { DbClient } from "../_shared/supabase-clients.ts";

const BUCKET = "report-shots";
const POLL_MS = 3000;
/** How long one worker invocation waits for pictures in all, unless REPORT_PICTURE_BUDGET_MS says otherwise. */
const DEFAULT_BUDGET_MS = 120_000;

export type PictureClock = {
  deadline: number;
  now: () => number;
  sleep: (ms: number) => Promise<unknown>;
};

/** A clock whose deadline is the budget from now. */
export function pictureClock(env = Deno.env): PictureClock {
  const budget =
    Number(env.get("REPORT_PICTURE_BUDGET_MS")) || DEFAULT_BUDGET_MS;
  return {
    deadline: Date.now() + budget,
    now: () => Date.now(),
    sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  };
}

/**
 * Queues the share link's picture and waits for it; a signed URL valid for a
 * day, or null when the deadline passed, the run failed or nothing was stored.
 */
export async function reportPictureUrl(
  admin: DbClient,
  clock: PictureClock,
  tenantId: string,
  shareUrl: string,
): Promise<string | null> {
  if (clock.now() >= clock.deadline) {
    console.warn("[scheduled-report-worker] no time left for a report picture");
    return null;
  }
  const { data: run, error } = await admin
    .from("marketing_runs")
    .insert({
      tenant_id: tenantId,
      kind: "report_shot",
      status: "queued",
      input: { share_url: shareUrl },
    })
    .select("id")
    .single();
  if (error) {
    throw error;
  }

  const path = await storedPath(admin, clock, tenantId, run.id);
  if (!path) {
    return null;
  }
  const { data: signed, error: signError } = await admin.storage
    .from(BUCKET)
    .createSignedUrl(path, 24 * 60 * 60);
  if (signError) {
    throw signError;
  }
  return signed.signedUrl;
}

/** The run's stored picture path once it completes; null when it fails or the deadline passes. */
async function storedPath(
  admin: DbClient,
  clock: PictureClock,
  tenantId: string,
  runId: string,
): Promise<string | null> {
  // Bounded by polls as well as by the clock, so a stopped clock cannot hold the worker.
  const polls = Math.ceil((clock.deadline - clock.now()) / POLL_MS);
  for (let poll = 0; poll < polls && clock.now() < clock.deadline; poll++) {
    await clock.sleep(POLL_MS);
    const { data, error } = await admin
      .from("marketing_runs")
      .select("status, output, error")
      .eq("id", runId)
      .eq("tenant_id", tenantId)
      .single();
    if (error) {
      throw error;
    }
    if (data.status === "completed") {
      const output = data.output as { image_path?: unknown } | null;
      const path =
        typeof output?.image_path === "string" ? output.image_path : "";
      return path.startsWith(`${tenantId}/`) ? path : null;
    }
    if (data.status === "failed") {
      console.warn("[scheduled-report-worker] report picture run failed", {
        runId,
        error: data.error,
      });
      return null;
    }
  }
  console.warn("[scheduled-report-worker] report picture not ready in time", {
    runId,
  });
  return null;
}
