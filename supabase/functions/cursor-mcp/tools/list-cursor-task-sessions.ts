import type { ToolArgs, ToolCtx } from "./contracts.ts";
import { sbClient } from "../config.ts";
import {
  formatCursorSessionsForAgent,
  listCursorTaskSessions,
} from "../../_shared/cursor-session-tracker.ts";

/** The list_cursor_task_sessions tool's schema. */
export const listCursorTaskSessionsSchema = {
  name: "list_cursor_task_sessions",
  description:
    "Read-only: list Cursor Cloud Agent sessions tracked by AIOS (bc-… per task). " +
    "Use to find which session belongs to which task — no fixed session id needed. " +
    "Does NOT open a new Background Agent.",
  inputSchema: {
    type: "object",
    properties: {
      status: {
        type: "string",
        description:
          "Optional filter: active | running | completed | busy | failed",
      },
      limit: { type: "number", description: "Max rows (default 20)." },
    },
    additionalProperties: false,
  },
};

/** The list_cursor_task_sessions tool. */
export async function listCursorTaskSessionsTool(
  args: ToolArgs,
  ctx: ToolCtx,
): Promise<string> {
  const tenantId =
    ctx.tenantId || Deno.env.get("CURSOR_DEFAULT_TENANT_ID") || "";
  if (!tenantId) {
    throw new Error("list_cursor_task_sessions requires a tenant context.");
  }
  const sb = sbClient();
  if (!sb) {
    throw new Error("Supabase not configured.");
  }
  const statusRaw = String(args?.status || "active")
    .trim()
    .toLowerCase();
  const limit = Number(args?.limit || 20);
  const rows = await listCursorTaskSessions(sb, tenantId, {
    status: (statusRaw === "active" ? "active" : statusRaw) as any,
    limit: Number.isFinite(limit) ? limit : 20,
  });
  return formatCursorSessionsForAgent(rows);
}
