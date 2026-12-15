import { finalError } from "../guard.ts";
import { PREVIEW_PROVIDER } from "../providers/index.ts";
import type { Estimate, VideoProvider } from "../providers/types.ts";

/** Milliseconds between polls of the provider (CLIP_POLL_MS, default 10 s). */
function POLL_EVERY_MS() {
  return Number(process.env.CLIP_POLL_MS) || 10_000;
}

/** Milliseconds a job may run before it times out (CLIP_TIMEOUT_MS, default 15 min). */
function TIMEOUT_MS() {
  return Number(process.env.CLIP_TIMEOUT_MS) || 15 * 60_000;
}

/** Waits ms milliseconds. */
function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Polls the provider until the job ends and returns the clip's bytes and its cost: the
 * provider's own charge when it reports one, else the estimate.
 */
export async function awaitClipBytes(
  provider: VideoProvider,
  jobId: string,
  estimate: Estimate,
) {
  const deadline = Date.now() + TIMEOUT_MS();
  let result = await provider.poll(jobId);
  while (result.status === "pending") {
    if (Date.now() > deadline) {
      throw new Error(`${provider.name} job ${jobId} timed out`);
    }
    await sleep(POLL_EVERY_MS());
    result = await provider.poll(jobId);
  }
  // A paid job that failed stays failed: a retry would poll the same dead job. The free
  // preview makes a new clip on retry, so its failure may be retried.
  if (result.status !== "succeeded") {
    const message = result.error || `${provider.name} job ${jobId} failed`;
    throw provider.name === PREVIEW_PROVIDER
      ? new Error(message)
      : finalError(message);
  }

  // The provider's own charge when it reports one (OpenRouter), else the estimate.
  const costUsd =
    result.costUsd !== undefined && Number.isFinite(result.costUsd)
      ? result.costUsd
      : estimate.usd;
  let bytes = result.bytes;
  if (!bytes) {
    // A succeeded job without bytes carries its link (fetch reads a missing one as "undefined").
    const response = await fetch(String(result.url));
    if (!response.ok) {
      throw new Error(
        `clip download ${response.status} (job ${jobId} kept for retry)`,
      );
    }
    bytes = new Uint8Array(await response.arrayBuffer());
  }
  return { bytes, costUsd };
}
