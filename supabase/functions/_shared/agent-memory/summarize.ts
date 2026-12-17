import { z } from "npm:zod@3.25.76";
import { aiChatJSON, aiEmbed, hasAiKey } from "../ai.ts";
import { errorMessage } from "../error-message.ts";
import type { DbClient } from "../supabase-clients.ts";

const embed = aiEmbed;

/** Serialize the vector for the database vector column. */
export function embeddingText(emb: Array<number> | null) {
  return emb ? JSON.stringify(emb) : null;
}

const memorySummarySchema = z.object({
  title: z.string().optional().catch(undefined),
  summary: z.string().optional().catch(undefined),
  category: z.string().optional().catch(undefined),
  importance: z.unknown(),
});

/** Validate the model-generated memory title and summary. */
function readMemorySummary(raw: unknown) {
  const parsed = memorySummarySchema.safeParse(raw);

  return parsed.success ? parsed.data : null;
}

/** Summarize the exchange and persist its validated memory and embedding. */
export async function summarizeAndStoreAgentMemory(opts: {
  supabase: DbClient;
  tenant_id: string;
  agent_id: string;
  user_message: string;
  assistant_output: string;
  tools_used: Array<string>;
}) {
  try {
    if (!(await hasAiKey())) {
      return;
    }

    const {
      supabase,
      tenant_id,
      agent_id,
      user_message,
      assistant_output,
      tools_used,
    } = opts;
    if (!user_message?.trim() || !assistant_output?.trim()) {
      return;
    }

    const prompt = `סכם את האינטראקציה הבאה בין משתמש לסוכן AI ב-2-3 משפטים. החזר JSON תקין בלבד עם השדות: title (כותרת קצרה), summary (סיכום), category (אחד מ: conversation, instruction, fact, task, preference), importance (1-100).
משתמש: ${user_message.slice(0, 2000)}
סוכן: ${assistant_output.slice(0, 2000)}
כלים: ${tools_used.join(", ") || "ללא"}`;

    const parsed = readMemorySummary(await aiChatJSON<unknown>(prompt));
    if (!parsed || !parsed.title || !parsed.summary) {
      return;
    }

    const emb = await embed(`${parsed.title}\n${parsed.summary}`);

    await supabase.from("agent_memory").insert({
      tenant_id,
      agent_id,
      category: parsed.category ? parsed.category : "conversation",
      title: String(parsed.title).slice(0, 200),
      summary: String(parsed.summary).slice(0, 2000),
      summary_embedding: embeddingText(emb),
      importance: Math.min(100, Math.max(1, Number(parsed.importance) || 50)),
      metadata: { tools_used },
    });
  } catch (e) {
    console.error("[agent-memory] store error:", errorMessage(e));
  }
}
