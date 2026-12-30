import { logAiUsage } from "../../_shared/ai-usage-log.ts";
import type { LLMTarget } from "./contracts.ts";

/** Records what a round of an org that runs on AIOS's keys used, under the org. */
export function logAiosKeyRound(
  target: LLMTarget,
  tenantId: string,
  usage: { input: number; output: number },
): void {
  if (!target.aiosKey) {
    return;
  }
  logAiUsage({
    source: "carmen-chat",
    model: target.label,
    tokens_in: usage.input,
    tokens_out: usage.output,
    tenant_id: tenantId,
    meta: { key: "aios" },
  });
}
