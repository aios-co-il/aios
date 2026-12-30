import { logAiosKeyRound } from "../llm/aios-key-usage.ts";
import { readChatUsage } from "./completion-contracts.ts";
import type { RunState } from "./state.ts";

/** Adds a round's tokens to the run, and logs them when the round ran on AIOS's key. */
export function recordRoundUsage(run: RunState, completion: unknown): void {
  const usage = readChatUsage(completion);
  if (!usage) {
    return;
  }
  run.usageTokensIn += usage.input;
  run.usageTokensOut += usage.output;
  logAiosKeyRound(run.llm, run.agent.tenant_id, usage);
}
