import type { DbClient } from "../_shared/supabase-clients.ts";
import type { RunRow } from "./rows.ts";
import { mediaKeys, requireKey } from "../_shared/org-keys/media-keys.ts";
import { getErrorMessage } from "../_shared/errors/error-message.ts";
import { readChatCompletion } from "./llm-response.ts";
import { logStep } from "./log-step.ts";

const AI_GATEWAY_URL = "https://api.openai.com/v1/chat/completions";

/** Record optional reflection and terminal run state. */
export async function finalizeRun(
  supabase: DbClient,
  run: RunRow,
  finalAnswer: string,
  status: "completed" | "failed",
  failureMessage?: string,
) {
  // Reflection: ask the model to summarize and write episodic memory.
  try {
    if (status === "completed") {
      const key = requireKey(
        await mediaKeys(supabase, run.tenant_id),
        "OpenAI",
      );
      const reflectResp = await fetch(AI_GATEWAY_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${key}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: run.model ?? "gpt-4o-mini",
          messages: [
            {
              role: "system",
              content:
                "סכם בקצרה (עד 3 משפטים) מה הסוכן השיג והאם יש לקח שכדאי לזכור לעתיד. ענה בעברית.",
            },
            {
              role: "user",
              content: `מטרה: ${run.goal}\nתשובה סופית: ${finalAnswer}`,
            },
          ],
        }),
      });
      if (reflectResp.ok) {
        const rdata = readChatCompletion(await reflectResp.json());
        const reflection = rdata.message?.content ?? "";
        if (reflection) {
          await supabase.from("agent_memory").insert({
            tenant_id: run.tenant_id,
            agent_id: run.agent_id,
            category: "run_reflection",
            memory_type: "episodic",
            title: run.goal.slice(0, 120),
            summary: reflection,
            importance: 60,
            metadata: { run_id: run.id, user_id: run.user_id },
          });
          await logStep(supabase, run, run.current_step + 1, "reflection", {
            thought: reflection,
            status: "success",
          });
        }
      }
    }
  } catch (e) {
    console.error("[reflection] failed:", getErrorMessage(e));
  }

  await supabase
    .from("agent_runs")
    .update({
      status,
      final_answer: finalAnswer,
      error_message: failureMessage ?? null,
      completed_at: new Date().toISOString(),
    })
    .eq("id", run.id);
}
