import type { ToolArgs, ToolCtx } from "./contracts.ts";
import { sbClient } from "../config.ts";
import { completeHumanCursorTask } from "../../_shared/cursor-task-queue.ts";

/** The complete_human_task tool's schema. */
export const completeHumanTaskSchema = {
  name: "complete_human_task",
  description:
    "Mark a public.tasks row complete after finishing Cursor work from the human task queue. " +
    "Call when context includes human_task_id. Automatically dispatches the next queued Cursor task.",
  inputSchema: {
    type: "object",
    properties: {
      task_id: {
        type: "string",
        description: "UUID from human_task_id in the task context.",
      },
      summary: {
        type: "string",
        description: "Short completion note for the task log.",
      },
    },
    required: ["task_id"],
  },
};

/** The complete_human_task tool. */
export async function completeHumanTaskTool(
  args: ToolArgs,
  ctx: ToolCtx,
): Promise<string> {
  const taskId = String(args?.task_id ?? "").trim();
  if (!taskId) {
    throw new Error("complete_human_task requires task_id.");
  }
  const summary = String(args?.summary ?? "").trim();
  const tenantId =
    ctx.tenantId || Deno.env.get("CURSOR_DEFAULT_TENANT_ID") || "";
  if (!tenantId) {
    throw new Error("complete_human_task requires a tenant context.");
  }
  const sb = sbClient();
  if (!sb) {
    throw new Error("Supabase not configured.");
  }
  const result = await completeHumanCursorTask(sb, {
    tenantId,
    taskId,
    summary,
  });
  return result.advanced
    ? `✅ משימה ${taskId} הושלמה. המשימה הבאה בתור נשלחה ל-Cursor.`
    : `✅ משימה ${taskId} הושלמה.`;
}
