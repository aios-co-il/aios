import type { ToolArgs, ToolCtx } from "./contracts.ts";
import { sbClient } from "../config.ts";
import {
  findCursorSessionForTask,
  formatCursorSessionsForAgent,
} from "../../_shared/cursor-session-tracker.ts";

/** The get_cursor_task_session tool's schema. */
export const getCursorTaskSessionSchema = {
  name: "get_cursor_task_session",
  description:
    "Read-only: look up the Cursor session for a human task id (public.tasks). " +
    "Returns session_id, url, display name, and status. Does NOT open a new agent.",
  inputSchema: {
    type: "object",
    properties: {
      task_id: { type: "string", description: "public.tasks.id (UUID)." },
    },
    required: ["task_id"],
    additionalProperties: false,
  },
};

/** The get_cursor_task_session tool. */
export async function getCursorTaskSessionTool(
  args: ToolArgs,
  ctx: ToolCtx,
): Promise<string> {
  const tenantId =
    ctx.tenantId || Deno.env.get("CURSOR_DEFAULT_TENANT_ID") || "";
  const taskId = String(args?.task_id ?? "").trim();
  if (!tenantId || !taskId) {
    throw new Error(
      "get_cursor_task_session requires task_id and tenant context.",
    );
  }
  const sb = sbClient();
  if (!sb) {
    throw new Error("Supabase not configured.");
  }
  const row = await findCursorSessionForTask(sb, tenantId, taskId);
  if (!row) {
    throw new Error(
      `No Cursor session tracked for task ${taskId}. ` +
        `Use list_cursor_task_sessions or assign the task to Cursor and dispatch again.`,
    );
  }
  return formatCursorSessionsForAgent([row]);
}
