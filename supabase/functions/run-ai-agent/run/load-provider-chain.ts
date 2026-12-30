import {
  bucketPictureStore,
  loadTurnPictures,
} from "../attachments/picture-store.ts";
import { pictureBucketOf } from "../attachments/picture-request.ts";
import { pictureCallerOf } from "./picture-caller.ts";
import { targetCanSee } from "../attachments/vision.ts";
import type { ProviderChainState } from "./loop-contracts.ts";
import type { RunState } from "./state.ts";
import type { LLMTarget } from "../llm/contracts.ts";
import { buildLLMChain } from "../llm/chain.ts";
import { lazyBrainTail } from "../../_shared/carmen/brain-engine/openrouter-tail.ts";
import { alertNoWorkingAi } from "../../_shared/ai-outage/alert.ts";
import { withinChatLimit } from "../llm/chat-limit.ts";
import { openRouterBeforeGemini } from "../llm/openrouter-first.ts";
import { NO_ACTIVE_CONNECTION } from "../llm/no-active-connection.ts";

/** Initializes the same internal/connected chain before round execution. */
export async function loadProviderChain(
  run: RunState,
): Promise<ProviderChainState> {
  const isolatedChatModel =
    run.pinSkillsOnly &&
    (run.model === "manus/manus-1" || run.model === "manus-1")
      ? "google/gemini-3-flash-preview"
      : run.model;

  if (isolatedChatModel !== run.model) {
    console.log(
      `[AGENT] pin_skills_only: remapping ${run.model} → ${isolatedChatModel} for isolated chat`,
    );
  }

  // A picked model brain runs this same loop on its own endpoint and key;
  // "נתב חכם" may continue on Carmen's own engine when its brains fail.
  const runsInternal =
    !run.input.brainEngine || run.input.brainEngine.fallbackInternal;
  const llmChain: Array<LLMTarget> = run.input.brainEngine
    ? [
        ...run.input.brainEngine.targets,
        ...(run.input.brainEngine.fallbackInternal
          ? await buildLLMChain(
              run.supabase,
              run.agent.tenant_id,
              isolatedChatModel,
            )
          : []),
      ]
    : await buildLLMChain(run.supabase, run.agent.tenant_id, isolatedChatModel);
  const allowed =
    !run.appChatTurn ||
    (await withinChatLimit(run.supabase, run.agent.tenant_id, llmChain));
  // Carmen's own engine ends on the tenant's OpenRouter brain, read only once the chain
  // runs out, so a missing or refused provider key continues there instead of failing.
  if (runsInternal) {
    await openRouterBeforeGemini(llmChain, run.input.internalTail);
  }
  const extendChain = lazyBrainTail<LLMTarget>(
    llmChain,
    runsInternal ? run.input.internalTail : undefined,
  );

  if (llmChain.length === 0) {
    await extendChain();
    // Past the daily chat limit the chain is empty although its providers work.
    if (llmChain.length === 0 && runsInternal && allowed) {
      await alertNoWorkingAi(run.supabase, run.agent.tenant_id);
    }
  }

  if (llmChain.length === 0) {
    throw new Error(
      allowed
        ? NO_ACTIVE_CONNECTION
        : "הארגון הגיע למכסת הצ'אט היומית. אפשר לנסות שוב מחר.",
    );
  }
  run.turnPictures = await loadTurnPictures(
    bucketPictureStore(run.supabase, pictureBucketOf(pictureCallerOf(run))),
    run.pictureRequest,
    { wanted: llmChain.some(targetCanSee), userId: run.callerUserId },
  );
  run.pictureRefusers = new Set<string>();

  const chain: ProviderChainState = { llmChain, activeIdx: 0, extendChain };
  run.llm = llmChain[chain.activeIdx];
  console.log(`[AGENT] LLM chain: ${llmChain.map((c) => c.label).join(" → ")}`);

  return chain;
}
