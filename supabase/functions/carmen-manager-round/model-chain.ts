/**
 * Carmen's chain for the manager round (AIO-594): her engine and the models
 * she falls back to, on the keys the tenant runs on (buildLLMChain), then the
 * tenant's OpenRouter brain under the rules of Carmen's last link
 * (openRouterTail). See tenant-model.ts.
 */
import { findCarmenAgent } from "../_shared/carmen.ts";
import { openRouterTail } from "../_shared/carmen/brain-engine/openrouter-tail.ts";
import { resolveModelId } from "../_shared/models.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import { buildLLMChain } from "../run-ai-agent/llm/chain.ts";

/**
 * The tenant's chat endpoint, key and model name, and whether it takes
 * `response_format: json_object` (Anthropic's compatible endpoint refuses it;
 * the prompt already asks for JSON only).
 */
export type ModelTarget = {
  url: string;
  key: string;
  model: string;
  jsonMode: boolean;
};

/** The tenant's Carmen agent lookup (findCarmenAgent). */
type FindAgent = (
  db: DbClient,
  tenantId: string,
) => Promise<{ engine: string | null } | null>;

/** Carmen's engine and fallbacks on the tenant's keys, then its OpenRouter brain; either may be absent. */
export async function loadChain(
  db: DbClient,
  tenantId: string,
  reads: { findAgent?: FindAgent; readTail?: typeof openRouterTail } = {},
): Promise<Array<ModelTarget>> {
  const [own, tail] = await Promise.all([
    loadKeyed(db, tenantId, reads.findAgent),
    loadTail(db, tenantId, reads.readTail ?? openRouterTail),
  ]);
  const chain = [...own, ...tail];
  if (!chain.length) {
    logNoModel(tenantId, "no link in Carmen's chain");
  }
  return chain;
}

/**
 * The tenant's OpenRouter link; a failed read counts as no link (logged), so
 * Carmen's own engine still runs.
 */
async function loadTail(
  db: DbClient,
  tenantId: string,
  readTail: typeof openRouterTail,
): Promise<Array<ModelTarget>> {
  try {
    const targets = await readTail(
      db,
      { kind: "service", userId: null },
      { tenant_id: tenantId },
    );
    return targets.map(({ url, key, model }) => ({
      url,
      key,
      model,
      jsonMode: true,
    }));
  } catch (error) {
    console.warn(
      `[carmen-manager-round] OpenRouter link unavailable for tenant ${tenantId}: ${error instanceof Error ? error.message : String(error)}`,
    );
    return [];
  }
}

/**
 * Carmen's engine, then her fallback models, each with the key the tenant runs
 * on for its provider; empty (logged) when the tenant has no Carmen, her engine
 * is Manus, or no key is saved.
 */
export async function loadKeyed(
  db: DbClient,
  tenantId: string,
  findAgent: FindAgent = findCarmenAgent,
): Promise<Array<ModelTarget>> {
  const agent = await findAgent(db, tenantId);
  if (!agent) {
    logNoModel(tenantId, "no active Carmen agent");
    return [];
  }
  const modelId = resolveModelId(agent.engine);
  if (modelId.startsWith("manus/")) {
    logNoModel(tenantId, "Carmen's engine is not a chat model");
    return [];
  }
  const chain = await buildLLMChain(db, tenantId, modelId);
  return chain.map(({ url, key, model, provider }) => ({
    url,
    key,
    model,
    jsonMode: provider !== "anthropic",
  }));
}

/** Says why the run has no model, so a tenant without one shows in the logs. */
function logNoModel(tenantId: string, why: string): void {
  console.warn(
    `[carmen-manager-round] no model for tenant ${tenantId}: ${why}; the markers decide`,
  );
}
