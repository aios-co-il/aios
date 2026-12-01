import { toolInputObjectSchema } from "../tool-input-schemas.ts";
import { z } from "npm:zod@3.25.76";
import { optionalToolTextSchema } from "../tool-input-schemas.ts";
import type { ToolExecutionContext } from "../tool-context.ts";
import { saveAgentMemory } from "../../_shared/agent-memory.ts";

/** Preserves the existing save_memory executor and side-effect order. */
export async function executeSaveMemory(
  args: SaveMemoryArgs,
  context: ToolExecutionContext,
) {
  const input = saveMemoryInputSchema.parse(args);

  const { supabase, tenantId, userId, agentId } = context;

  const cat = input.category || "general";
  const { data, error } = await supabase
    .from("ai_memory")
    .upsert(
      {
        tenant_id: tenantId,
        user_id: userId && userId !== "system" ? userId : null,
        key: input.key,
        content: input.content,
        category: cat,
      },
      {
        onConflict: "user_id,tenant_id,category,key",
        ignoreDuplicates: false,
      },
    )
    .select("key, category")
    .single();
  if (error) {
    throw error;
  }
  // Mirror to agent_memory (Hermes FTS layer) for cross-conversation recall
  const importanceMap: Record<string, number> = {
    instructions: 95,
    preferences: 85,
    personal: 80,
    projects: 70,
    clients: 70,
    workflows: 65,
    general: 50,
  };
  // executeTool param is agentId — bare `agent_id` was a ReferenceError ("agent_id is not defined").
  saveAgentMemory({
    supabase,
    tenant_id: tenantId,
    agent_id: (agentId || null) as string,
    category: cat,
    title: input.key,
    summary: input.content,
    importance: importanceMap[cat] ?? 60,
    metadata: {
      source: "save_memory",
      key: input.key,
      user_id: userId || "system",
    },
  }).catch((error) => {
    console.error("[save-memory] indexing failed", error);
  });
  return { saved: true, key: data.key, category: data.category };
}

type SaveMemoryArgs = {
  key: string;
  content: string;
  category?:
    | "preferences"
    | "projects"
    | "clients"
    | "workflows"
    | "personal"
    | "instructions";
};

/** Fields consumed by saveMemory; parse once before executing the tool. */
const saveMemoryInputSchema = toolInputObjectSchema.pipe(
  z.object({
    category: optionalToolTextSchema,
    key: optionalToolTextSchema.pipe(
      z.string({ required_error: "key is required" }),
    ),
    content: optionalToolTextSchema.pipe(
      z.string({ required_error: "content is required" }),
    ),
  }),
);
