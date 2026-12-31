import {
  firstChoiceMessage,
  isChatCompletionMessage,
} from "./completion-contracts.ts";
import { providerRefusedPictures } from "../attachments/picture-turn.ts";
import { fetchChainLink } from "../llm/link-fetch.ts";
import type { RunState } from "./state.ts";
import { movesToNextLink } from "../../_shared/carmen/brain-engine/openrouter-tail.ts";
import { alertNoWorkingAi } from "../../_shared/ai-outage/alert.ts";
import { isDeadKey } from "../llm/dead-key.ts";
import { recordProviderFailover } from "../llm/failover.ts";
import { failoverReason } from "../../_shared/carmen/brain-engine/openrouter-tail.ts";
import { NO_ACTIVE_CONNECTION } from "../llm/no-active-connection.ts";
import { connectedBrainHint } from "../llm/connection-hint.ts";
import { buildRoundPayload } from "./model-round-payload.ts";
import type { ProviderChainState } from "./loop-contracts.ts";

/** A connection that works, but not this minute. */
const RATE_LIMITED = "מגבלת קצב. נסה שוב.";

/** Retries the same round on the next allowed provider before consuming another round. */
export async function requestModelRound(
  run: RunState,
  chain: ProviderChainState,
  round: number,
): Promise<Response> {
  let res: Response;
  let forceTool = true;
  while (true) {
    const payload = buildRoundPayload(run, round, forceTool);
    console.log(
      `[AGENT] Round ${round + 1}/${run.maxRounds}, provider=${run.llm.label}`,
    );
    res = await fetchChainLink(run.llm, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${run.llm.key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      // A tenant-set endpoint may not bounce the request (and key) elsewhere.
      redirect: run.llm.connectionId ? "manual" : "follow",
    });
    // A connected brain's 200 must be a chat completion; anything else
    // counts as that brain failing, so the chain can move on.
    const malformed =
      res.ok && !!run.llm.connectionId
        ? await res
            .clone()
            .json()
            .then((d: unknown) => !isConnectedCompletion(firstChoiceMessage(d)))
            .catch(() => true)
        : false;

    if (res.ok && !malformed) {
      break;
    }

    const err = malformed
      ? "המוח החזיר תשובה לא תקינה (בלי הודעה)."
      : await res.text();
    console.error(
      `[AGENT] AI error ${res.status} on ${run.llm.label}:`,
      err.substring(0, 200),
    );

    const deadKey = !malformed && isDeadKey(res.status, err);

    // Not every model takes a forced tool, so the same one is asked again without it. An empty
    // balance can answer 400 too, and says nothing about the tool.
    if (res.status === 400 && !deadKey && payload.tool_choice === "required") {
      forceTool = false;
      continue;
    }

    chain.workingKey ||= !deadKey;

    // A 429, a refused key (401/402/403), a body signalling exhausted balance/quota or a
    // model the endpoint cannot serve (not a chat model / model_not_found) triggers
    // failover. A connected brain may also fail on size, model or auth; any failure moves
    // on, and the chain holds only what this brain plan allowed.
    if (
      movesToNextLink(res.status, err, !!run.llm.connectionId) &&
      (chain.activeIdx < chain.llmChain.length - 1 ||
        (await chain.extendChain()))
    ) {
      const from = run.llm.label;
      chain.rateLimited ||= res.status === 429 && !deadKey;
      chain.activeIdx++;
      run.llm = chain.llmChain[chain.activeIdx];
      forceTool = true;
      recordProviderFailover(
        run.supabase,
        run.agent.tenant_id,
        from,
        run.llm.label,
        malformed ? "תגובה לא תקינה" : failoverReason(res.status, err),
      ).catch(() => {});
      continue; // retry the same round on the next provider
    }
    if (
      providerRefusedPictures(
        res.status,
        run.turnPictures,
        run.llm,
        run.pictureRefusers,
      )
    ) {
      run.pictureRefusers.add(run.llm.label);
      console.warn(
        `[AGENT] ${run.llm.label} refused the attached pictures (${res.status}); asking again without them`,
      );
      continue;
    }

    // The chain ended on a key that cannot be used, so nothing here can answer. A brain the
    // user picked, with no fallback, is named instead: the org's other keys were not tried.
    const pickedOnly =
      !!run.input.brainEngine && !run.input.brainEngine.fallbackInternal;
    if (!pickedOnly && deadKey) {
      if (!chain.workingKey) {
        await alertNoWorkingAi(run.supabase, run.agent.tenant_id);
      }
      throw new Error(chain.rateLimited ? RATE_LIMITED : NO_ACTIVE_CONNECTION);
    }

    if (run.llm.connectionId) {
      throw new Error(
        `${run.llm.label}: ${res.status} ${connectedBrainHint(res.status, err)}`,
      );
    }

    if (res.status === 429) {
      throw new Error(RATE_LIMITED);
    }

    throw new Error(`AI error: ${res.status} ${err}`);
  }

  return res;
}

/** Connected endpoints must provide content or a tool call; explicit null without tools retains the silent-turn policy. */
function isConnectedCompletion(value: unknown): boolean {
  return (
    isChatCompletionMessage(value) &&
    (typeof value.content === "string" ||
      value.content === null ||
      !!value.tool_calls?.length)
  );
}
