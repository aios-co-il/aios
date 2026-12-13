// Polling an OpenRouter video job: its status, then the finished clip's bytes, downloaded
// with the tenant key (the content URL needs it), and the cost OpenRouter charged.
import { providerJson } from "./json.ts";
import type { OpenRouterVideoResponse } from "./responses.ts";
import type { FetchImpl, PollResult } from "./types.ts";

/** OpenRouter's API base: `OPENROUTER_API_BASE`, else the public API. */
export function openRouterBase() {
  return (
    process.env.OPENROUTER_API_BASE || "https://openrouter.ai/api/v1"
  ).replace(/\/$/, "");
}

/** One poll of job `jobId`; `auth` gives the request headers (it throws without a key). */
export async function pollOpenRouterJob(
  fetchImpl: FetchImpl,
  auth: () => Record<string, string>,
  jobId: string,
): Promise<PollResult> {
  const id = encodeURIComponent(jobId);
  const response = await fetchImpl(`${openRouterBase()}/videos/${id}`, {
    headers: auth(),
  });
  const data = await providerJson<OpenRouterVideoResponse>(response);
  if (!response.ok) {
    throw new Error(
      `openrouter poll ${response.status}: ${JSON.stringify(data.error ?? data).slice(0, 200)}`,
    );
  }
  if (data.status === "completed") {
    // The content URL needs the key, so the worker gets bytes, not a URL.
    const video = await fetchImpl(
      `${openRouterBase()}/videos/${id}/content?index=0`,
      {
        headers: auth(),
      },
    );
    if (!video.ok) {
      throw new Error(
        `openrouter download ${video.status} (job ${jobId} kept for retry)`,
      );
    }
    const cost = Number(data.usage?.cost);
    return {
      status: "succeeded",
      bytes: new Uint8Array(await video.arrayBuffer()),
      // What OpenRouter actually charged; the run records it instead of the estimate.
      // A job not priced yet reads 0: the run keeps its estimate then.
      ...(Number.isFinite(cost) && cost > 0 ? { costUsd: cost } : {}),
    };
  }
  if (
    data.status &&
    ["failed", "cancelled", "canceled", "expired"].includes(data.status)
  ) {
    return {
      status: "failed",
      error:
        (typeof data.error === "string" ? data.error : data.error?.message) ||
        `openrouter job ${data.status}`,
    };
  }
  return { status: "pending" };
}
