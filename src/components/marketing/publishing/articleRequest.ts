import { invokeEdgeFunction } from "@/lib/edgeFunctionInvoke";

type ArticleReply = {
  generated?: number;
  failed?: number;
  results?: Array<{ id: string; ok: boolean; error?: string }>;
};

export type ArticleRequestOutcome = {
  generated: number;
  failed: number;
  reason: string | null;
};

/**
 * One generate-publishing-articles request for one article. A refused request
 * (for example a missing model key) counts as one failure; the first reason the
 * function gives is kept for the toast and logged.
 */
export async function runArticleRequest(
  body: Record<string, unknown>,
): Promise<ArticleRequestOutcome> {
  try {
    const data = await invokeEdgeFunction<ArticleReply>(
      "generate-publishing-articles",
      body,
    );
    const reason = data.results?.find((result) => !result.ok)?.error ?? null;
    if (reason) {
      console.error("[publishing] article request failed", reason);
    }
    return {
      generated: Number(data.generated ?? 0),
      failed: Number(data.failed ?? 0),
      reason,
    };
  } catch (error: unknown) {
    console.error("[publishing] article request failed", error);
    return {
      generated: 0,
      failed: 1,
      reason: error instanceof Error ? error.message : String(error),
    };
  }
}

/** The run's counts, followed by the first failure reason when there is one. */
export function withReason(summary: string, reason: string | null): string {
  return reason ? `${summary}: ${reason}` : summary;
}
