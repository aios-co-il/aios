import { claimKeyTrial } from "../../_shared/carmen/key-trial.ts";
import { logAiUsage } from "../../_shared/ai-usage-log.ts";
import { llmEndpoint } from "../../_shared/llm-endpoint.ts";
import { resolveOpenAIKey } from "../../_shared/openai/resolve-key.ts";
import type { LLMTarget } from "./contracts.ts";

/** The model an org's trial of the app chat runs on. */
export const KEY_TRIAL_MODEL = "openai/gpt-5.4-mini";

/** Who asks: only a signed-in member's own app chat may use the trial. */
export type KeyTrialCaller = {
  appChatTurn: boolean;
  userId: string | null;
  tenantId: string;
};

type Deps = { claim: typeof claimKeyTrial; key: typeof resolveOpenAIKey };

/**
 * Extends the chain past the org's own keys: when `extendOwn` has nothing more to add, the org's
 * key trial (if one is running) adds one last link on AIOS's key. It is claimed once a turn.
 */
export function withKeyTrial(
  chain: Array<LLMTarget>,
  extendOwn: () => Promise<boolean>,
  caller: KeyTrialCaller,
  deps: Deps = { claim: claimKeyTrial, key: resolveOpenAIKey },
): () => Promise<boolean> {
  let tried = !caller.appChatTurn || !caller.userId;
  return async () => {
    if (await extendOwn()) {
      return true;
    }
    if (tried || !caller.userId) {
      return false;
    }
    tried = true;
    const key = await deps.key();
    if (!key || !(await deps.claim(caller.userId, "chat", caller.tenantId))) {
      return false;
    }
    const { provider, url, model } = llmEndpoint(KEY_TRIAL_MODEL);
    chain.push({
      provider,
      url,
      model,
      key,
      label: KEY_TRIAL_MODEL,
      keyTrial: true,
    });
    return true;
  };
}

/** Records what a round on the trial link used, under the org. */
export function logKeyTrialRound(
  target: LLMTarget,
  tenantId: string,
  usage: { input: number; output: number },
): void {
  if (!target.keyTrial) {
    return;
  }
  logAiUsage({
    source: "carmen-chat-trial",
    model: target.label,
    tokens_in: usage.input,
    tokens_out: usage.output,
    tenant_id: tenantId,
    meta: { key: "trial" },
  });
}
