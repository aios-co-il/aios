import { toolInputObjectSchema } from "../tool-input-schemas.ts";
import { z } from "npm:zod@3.25.76";
import {
  optionalToolTextSchema,
  optionalToolNumberSchema,
} from "../tool-input-schemas.ts";
import type { ToolExecutionContext } from "../tool-context.ts";
import { NO_MEMORY } from "../../_shared/carmen/memory-gate.ts";
import { recallAgentMemoryFTS } from "../../_shared/agent-memory.ts";

export async function executeRecallMemoryFts(
  args: RecallMemoryFtsArgs,
  context: ToolExecutionContext,
) {
  const input = recallMemoryFtsInputSchema.parse(args);

  const { supabase, tenantId, agentId, memoryReader } = context;

  // Hermes-style FTS recall across agent_memory (cross-session, importance-aware)
  const items = await recallAgentMemoryFTS(supabase, {
    tenant_id: tenantId,
    agent_id: (agentId || null) as string,
    query_text: input.query || "",
    limit: input.limit ?? 5,
    min_importance: input.min_importance || 0,
    reader: memoryReader ?? NO_MEMORY,
  });
  return { count: items.length, memories: items };
}

type RecallMemoryFtsArgs = {
  query: string;
  limit?: number;
  min_importance?: number;
};

const recallMemoryFtsInputSchema = toolInputObjectSchema.pipe(
  z.object({
    query: optionalToolTextSchema,
    limit: optionalToolNumberSchema,
    min_importance: optionalToolNumberSchema,
  }),
);
