import { toolInputObjectSchema } from "../tool-input-schemas.ts";
import { z } from "npm:zod@3.25.76";
import {
  optionalToolTextSchema,
  optionalToolNumberSchema,
} from "../tool-input-schemas.ts";
import type { ToolExecutionContext } from "../tool-context.ts";
import { recallAgentMemoryFTS } from "../../_shared/agent-memory.ts";

/** Preserves the existing recall_memory_fts executor and side-effect order. */
export async function executeRecallMemoryFts(
  args: RecallMemoryFtsArgs,
  context: ToolExecutionContext,
) {
  const input = recallMemoryFtsInputSchema.parse(args);

  const { supabase, tenantId, agentId } = context;

  // Hermes-style FTS recall across agent_memory (cross-session, importance-aware)
  const items = await recallAgentMemoryFTS(supabase, {
    tenant_id: tenantId,
    agent_id: (agentId || null) as string,
    query_text: input.query || "",
    limit: input.limit ?? 5,
    min_importance: input.min_importance || 0,
  });
  return { count: items.length, memories: items };
}

type RecallMemoryFtsArgs = {
  query: string;
  limit?: number;
  min_importance?: number;
};

/** Fields consumed by recallMemoryFts; parse once before executing the tool. */
const recallMemoryFtsInputSchema = toolInputObjectSchema.pipe(
  z.object({
    query: optionalToolTextSchema,
    limit: optionalToolNumberSchema,
    min_importance: optionalToolNumberSchema,
  }),
);
