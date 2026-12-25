import {
  chainChat,
  type ChainAnswer,
  type ChainOptions,
} from "../../ai-chain/chat-chain.ts";
import { logAiUsage } from "../../ai-usage-log.ts";
import { CORRECTION_CHAIN } from "./correction-chain.ts";
import {
  type CorrectionContext,
  correctionPrompt,
} from "./correction-prompt.ts";
import { isSafeCorrection } from "./safe-correction.ts";

// Someone waits for the text, so a slow provider hands over quickly.
const LINK_TIMEOUT_MS = 8_000;

/**
 * The transcript with misheard words and names fixed. It returns `heard` itself when no provider
 * answers or the answer is not a safe correction, and logs which of the two happened.
 */
export async function correctTranscript(
  heard: string,
  context: CorrectionContext & { tenantId?: string } = {},
  opts: Pick<ChainOptions, "links" | "fetchImpl"> = {},
): Promise<string> {
  const text = heard.trim();
  if (text.length < 2) {
    return text;
  }

  const answer = await chainChat(correctionPrompt(text, context), {
    links: CORRECTION_CHAIN,
    linkTimeoutMs: LINK_TIMEOUT_MS,
    ...opts,
  });
  if (!answer) {
    console.error("[live-correction] no provider answered, transcript kept");
    return text;
  }
  logCorrection(answer, context.tenantId);

  const corrected = answer.text.trim();
  if (!isSafeCorrection(text, corrected)) {
    console.warn("[live-correction] unsafe correction dropped", {
      model: answer.model,
      heardChars: text.length,
      correctedChars: corrected.length,
    });
    return text;
  }
  return corrected;
}

function logCorrection(answer: ChainAnswer, tenantId?: string): void {
  logAiUsage({
    source: "liveCorrection",
    model: answer.model,
    tokens_in: answer.tokensIn,
    tokens_out: answer.tokensOut,
    cost_usd: answer.costUsd,
    tenant_id: tenantId,
  });
}
