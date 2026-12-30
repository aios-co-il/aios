import { automationLoopKey } from "../status-fanout.ts";
import { jsonResponse } from "./http.ts";

export const MAX_EXECUTION_DEPTH = 10;
export const MAX_ACTIONS_PER_RUN = 50;
/** Includes the waits between WhatsApp messages (_shared/line-pacing/limits.ts). */
export const MAX_RUNTIME_SECONDS = 120;

/** Where this request sits in a chain of automations that trigger each other. */
export type ExecutionContext = {
  executionId: string;
  executionDepth: number;
  executionChain: Array<string>;
  entityKey: string;
  loopKey: string;
};

/** The chain context a request carries, with a new execution id when it has none. */
export function executionContext(requestBody: any): ExecutionContext {
  const executionId = requestBody._execution_id || crypto.randomUUID();
  const executionDepth = requestBody._execution_depth || 0;
  const executionChain: Array<string> = requestBody._execution_chain || [];
  const entityKey =
    requestBody.data?.lead_id ||
    requestBody.data?.entity_id ||
    requestBody.data?.group_id ||
    requestBody.data?.client_id ||
    "no-entity";
  return {
    executionId,
    executionDepth,
    executionChain,
    entityKey,
    loopKey: automationLoopKey(requestBody, entityKey),
  };
}

/** A 429 when the chain is too deep or would loop back on itself, else null. */
export function guardResponse(context: ExecutionContext): Response | null {
  if (context.executionDepth >= MAX_EXECUTION_DEPTH) {
    console.error(
      `🛑 SAFETY: Max execution depth (${MAX_EXECUTION_DEPTH}) reached. Aborting to prevent infinite recursion.`,
    );
    return jsonResponse(
      { error: "Max automation depth exceeded", depth: context.executionDepth },
      429,
    );
  }
  // Loop detection: the same trigger and entity already ran in this chain.
  const { loopKey, executionChain } = context;
  if (executionChain.includes(loopKey)) {
    console.error(
      `🛑 SAFETY: Loop detected! Key "${loopKey}" already in execution chain: [${executionChain.join(" → ")}]`,
    );
    return jsonResponse(
      { error: "Automation loop detected", loop_key: loopKey },
      429,
    );
  }
  // No time-based cooldown here: it used to drop every group message that
  // arrived within 30s of the previous one. Redelivered webhooks are now
  // deduplicated at the source by provider message id (green-api-webhook),
  // and the execution row is written only once automations have matched.
  return null;
}
