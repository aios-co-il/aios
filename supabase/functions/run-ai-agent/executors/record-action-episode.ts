import { toolInputObjectSchema } from "../tool-input-schemas.ts";
import { z } from "npm:zod@3.25.76";
import { toolStringListSchema } from "../tool-input-schemas.ts";
import type { ToolExecutionContext } from "../tool-context.ts";

export async function executeRecordActionEpisode(
  args: RecordActionEpisodeArgs & { topic?: string },
  context: ToolExecutionContext,
) {
  const input = recordActionEpisodeInputSchema.parse(args);

  const { supabase, tenantId, userId, conversationId, callerPhone } = context;
  const chat = context.waNotify ?? context.waChatScope;

  // Persist a heavy-action result into long-term memory so future calls
  // hit recall_recent_action instead of re-running.
  const topic = String(args.action_type || args.topic || "").trim();
  if (!topic) {
    throw new Error("action_type required");
  }
  const summary = input.summary.slice(0, 4000);
  const topicTags = input.topic_tags;
  const tags = topicTags && topicTags.length ? topicTags : [topic];
  const importance = Math.max(1, Math.min(100, Number(args.importance) || 50));
  const { data, error } = await supabase
    .from("carmen_memory_episodes")
    .insert({
      tenant_id: tenantId,
      topic,
      topic_tags: tags,
      summary,
      importance,
      ref_date: new Date().toISOString(),
      source_table: "agent_runs",
      participants: {
        user_id: userId,
        conversation_id: conversationId,
        ...(chat?.chat_id ? { chat_id: chat.chat_id } : {}),
        ...(callerPhone ? { caller_phone: callerPhone } : {}),
      },
    })
    .select("id")
    .single();
  if (error) {
    throw error;
  }
  return { episode_id: data.id, recorded: true };
}

type RecordActionEpisodeArgs = {
  action_type: string;
  summary: string;
  topic_tags?: Array<string>;
  importance?: number;
};

const recordActionEpisodeInputSchema = toolInputObjectSchema.pipe(
  z.object({
    summary: z
      .string({ required_error: "summary required" })
      .min(1, "summary required"),
    topic_tags: toolStringListSchema,
  }),
);
