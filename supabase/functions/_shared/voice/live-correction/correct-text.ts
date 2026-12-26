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
  type TextSource,
} from "./correction-prompt.ts";
import { keepsKnownWords, knownWords } from "./known-words.ts";
import { isSafeCorrection } from "./safe-correction.ts";

// Someone waits for the text, so a slow provider hands over quickly.
const LINK_TIMEOUT_MS = 8_000;

/** The `ai_usage_log` source of each kind of correction. */
export const USAGE_SOURCES: Record<TextSource, string> = {
  dictated: "liveCorrection",
  typed: "typingCorrection",
};

type TextContext = CorrectionContext & { tenantId?: string };

/**
 * The text with misheard or mistyped words and names fixed. It returns the text itself when no provider
 * answers or the answer is not a safe correction, and logs which of the two happened.
 */
export async function correctText(
  written: string,
  context: TextContext = {},
  opts: Pick<ChainOptions, "links" | "fetchImpl"> = {},
): Promise<string> {
  const text = written.trim();
  if (text.length < 2) {
    return text;
  }

  const knownNames = knownWords(context.knownNames);
  const answer = await chainChat(
    correctionPrompt(text, { ...context, knownNames }),
    { links: CORRECTION_CHAIN, linkTimeoutMs: LINK_TIMEOUT_MS, ...opts },
  );
  if (!answer) {
    console.error("[live-correction] no provider answered, text kept");
    return text;
  }
  logCorrection(answer, context);

  const corrected = answer.text.trim();
  if (
    !isSafeCorrection(text, corrected) ||
    !keepsKnownWords(text, corrected, knownNames)
  ) {
    console.warn("[live-correction] unsafe correction dropped", {
      model: answer.model,
      chars: text.length,
      correctedChars: corrected.length,
    });
    return text;
  }
  return corrected;
}

function logCorrection(answer: ChainAnswer, context: TextContext): void {
  logAiUsage({
    source: USAGE_SOURCES[context.source ?? "dictated"],
    model: answer.model,
    tokens_in: answer.tokensIn,
    tokens_out: answer.tokensOut,
    cost_usd: answer.costUsd,
    tenant_id: context.tenantId,
  });
}
