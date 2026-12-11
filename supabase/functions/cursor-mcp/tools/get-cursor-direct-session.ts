import type { ToolArgs, ToolCtx } from "./contracts.ts";
import {
  missingCursorDirectSessionError,
  resolveCursorDirectSession,
} from "../../_shared/cursor-direct-session.ts";
import { runtimeEnv, sbClient } from "../config.ts";

/** The get_cursor_direct_session tool's schema. */
export const getCursorDirectSessionSchema = {
  name: "get_cursor_direct_session",
  description:
    "Read-only: return the fixed Cursor Direct chat (bc-…) configured for this tenant/environment. " +
    "Does NOT open a new Background Agent or consume usage-based credits. " +
    "Call before reply_to_cursor_session for connection tests " +
    '(e.g. "תעבירי לקרסר: בדיקת חיבור מפריוויו", "בדיקת ערוץ ישיר"). ' +
    "Never use ask_cursor or request_dev_task for those.",
  inputSchema: {
    type: "object",
    properties: {},
    additionalProperties: false,
  },
};

/** The get_cursor_direct_session tool. */
export async function getCursorDirectSessionTool(
  args: ToolArgs,
  ctx: ToolCtx,
): Promise<string> {
  const fixed = await resolveCursorDirectSession(sbClient(), {
    tenantId: ctx.tenantId,
    env: runtimeEnv(),
  });
  if (!fixed) {
    throw new Error(missingCursorDirectSessionError());
  }
  console.log(
    `[cursor-mcp] get_cursor_direct_session session_id=${fixed.sessionId} source=${fixed.source}`,
  );
  return (
    `Fixed Cursor Direct session (read-only, no new Background Agent):\n` +
    `session_id: ${fixed.sessionId}\n` +
    `url: ${fixed.sessionUrl}\n` +
    `source: ${fixed.source}\n\n` +
    `For connection tests, call reply_to_cursor_session({ message: "…" }) ` +
    `or pass session_id explicitly. Do not use ask_cursor.`
  );
}
