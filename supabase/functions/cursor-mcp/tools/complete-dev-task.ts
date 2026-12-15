import type { ToolArgs, ToolCtx } from "./contracts.ts";
import { sbClient } from "../config.ts";

/** The complete_dev_task tool's schema. */
export const completeDevTaskSchema = {
  name: "complete_dev_task",
  description:
    "Mark a Carmen dev_tasks row done after finishing work dispatched via dev_task_id in context. " +
    "reply_to_aios_session also auto-completes when the answer is delivered; use this if you need an explicit done before or without the callback.",
  inputSchema: {
    type: "object",
    properties: {
      dev_task_id: {
        type: "string",
        description: "UUID from dev_task_id in the task context.",
      },
      summary: {
        type: "string",
        description: "Optional completion note (PR link may be parsed).",
      },
      pr_url: { type: "string", description: "Optional GitHub PR URL." },
    },
    required: ["dev_task_id"],
  },
};

/** The complete_dev_task tool. */
export async function completeDevTaskTool(
  args: ToolArgs,
  ctx: ToolCtx,
): Promise<string> {
  const devTaskId = String(args?.dev_task_id ?? "").trim();
  if (!devTaskId) {
    throw new Error("complete_dev_task requires dev_task_id.");
  }
  const tenantId =
    ctx.tenantId || Deno.env.get("CURSOR_DEFAULT_TENANT_ID") || "";
  if (!tenantId) {
    throw new Error("complete_dev_task requires a tenant context.");
  }
  const sb = sbClient();
  if (!sb) {
    throw new Error("Supabase not configured.");
  }
  const { completeDevTaskById } = await import("../../_shared/dev-tasks.ts");
  const task = await completeDevTaskById(sb, {
    tenantId,
    taskId: devTaskId,
    summary: String(args?.summary ?? "").trim() || undefined,
    prUrl: String(args?.pr_url ?? "").trim() || null,
  });
  return `✅ משימת פיתוח ${task.id} סומנה כבוצעה (${task.status}).`;
}
