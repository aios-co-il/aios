import type { DbClient } from "../_shared/supabase-clients.ts";
import type { RunRow } from "./rows.ts";
import { readToolAction } from "./tool-contracts.ts";
import type { RunMessage } from "./contracts.ts";

// Reconstruct OpenAI-style messages from action log (for resume).
/** Rebuild model messages from persisted tool actions and observations. */
export async function reconstructMessages(
  supabase: DbClient,
  run: RunRow,
  systemPrompt: string,
) {
  const messages: Array<RunMessage> = [
    { role: "system", content: systemPrompt },
    { role: "user", content: run.goal },
  ];
  const { data: log } = await supabase
    .from("agent_action_log")
    .select("step_index, step_kind, thought, action_details, observation")
    .eq("run_id", run.id)
    .order("step_index", { ascending: true });
  for (const row of log ?? []) {
    if (row.step_kind === "tool") {
      const action = readToolAction(row.action_details);
      if (!action) {
        console.warn("[run-ai-agent-v2] skipping malformed saved tool action", {
          runId: run.id,
          step: row.step_index,
        });
        continue;
      }
      const toolName = action?.tool_name;
      const toolInput = action?.tool_input ?? {};
      const callId = `call_${row.step_index}`;
      messages.push({
        role: "assistant",
        content: row.thought || null,
        tool_calls: [
          {
            id: callId,
            type: "function",
            function: { name: toolName, arguments: JSON.stringify(toolInput) },
          },
        ],
      });
      if (row.observation != null) {
        messages.push({
          role: "tool",
          tool_call_id: callId,
          content:
            typeof row.observation === "string"
              ? row.observation
              : JSON.stringify(row.observation),
        });
      }
    }
  }
  return messages;
}
