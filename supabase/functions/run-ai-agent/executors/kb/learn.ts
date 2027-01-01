import { toolInputObjectSchema } from "../../tool-input-schemas.ts";
import { z } from "npm:zod@3.25.76";
import {
  optionalToolTextSchema,
  toolNumberSchema,
  toolStringListSchema,
} from "../../tool-input-schemas.ts";
import type { Database } from "../../../_shared/database.types.ts";
import type { ToolExecutionContext } from "../../tool-context.ts";
import { aiEmbed } from "../../../_shared/ai.ts";

export async function executeKbLearn(
  args: KbLearnArgs,
  context: ToolExecutionContext,
) {
  const input = kbLearnInputSchema.parse(args);

  const { supabase, tenantId, userId, conversationId } = context;
  const chat = context.waNotify ?? context.waChatScope;

  // Generate embedding (best-effort)
  let embedding: Array<number> | null = null;
  try {
    embedding = await aiEmbed(`${input.topic}\n\n${input.summary}`, {
      paidBy: tenantId,
    });
  } catch (error) {
    console.error("[kb-learn] best-effort operation failed", error);
  }
  const { data, error } = await supabase
    .from("carmen_memory_episodes")
    .insert({
      tenant_id: tenantId,
      topic: input.topic,
      topic_tags: input.topic_tags || [],
      summary: input.summary,
      summary_embedding:
        embedding as unknown as Database["public"]["Tables"]["carmen_memory_episodes"]["Insert"]["summary_embedding"],
      source_table: input.source_table || null,
      source_ids: input.source_ids || [],
      importance: Math.max(1, Math.min(10, input.importance ?? 5)),
      retention_score: 1.0,
      participants: {
        user_id: userId,
        conversation_id: conversationId,
        ...(chat?.chat_id ? { chat_id: chat.chat_id } : {}),
      },
      ref_date: new Date().toISOString(),
    })
    .select("id, topic")
    .single();
  if (error) {
    throw error;
  }
  return { learned: true, episode_id: data.id, topic: data.topic };
}

type KbLearnArgs = {
  topic: string;
  summary: string;
  topic_tags?: Array<string>;
  importance?: number;
  source_table?: string;
  source_ids?: Array<string>;
};

const kbLearnInputSchema = toolInputObjectSchema.pipe(
  z.object({
    topic: z.union([z.string(), z.number().transform(String)]),
    summary: optionalToolTextSchema.pipe(
      z.string({ required_error: "summary is required" }),
    ),
    topic_tags: toolStringListSchema,
    source_table: optionalToolTextSchema,
    source_ids: toolStringListSchema,
    importance: toolNumberSchema.optional(),
  }),
);
