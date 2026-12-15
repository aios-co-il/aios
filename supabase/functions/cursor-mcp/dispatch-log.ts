import { sbClient } from "./config.ts";
import {
  cursorSessionDisplayName,
  resolveAppEnv,
  touchCursorTaskSession,
  trackCursorTaskSession,
} from "../_shared/cursor-session-tracker.ts";

export async function logDispatch(args: {
  tenantId: string | null;
  agentId: string | null;
  tool: string;
  requestText: string;
  context: string;
  branch: string;
  sessionUrl: string;
  cursorAgentId: string;
  humanTaskId?: string | null;
  taskTitle?: string | null;
  displayName?: string | null;
  reused?: boolean;
}): Promise<void> {
  const sb = sbClient();
  if (!sb) {
    return;
  }
  try {
    await sb.from("cursor_dispatches").insert({
      tenant_id: args.tenantId,
      agent_id: args.agentId,
      tool: args.tool,
      request_text: args.requestText,
      context: args.context || null,
      branch: args.branch || null,
      session_url: args.sessionUrl || null,
      cursor_agent_id: args.cursorAgentId || null,
      human_task_id: args.humanTaskId || null,
    });

    if (!args.tenantId || !args.cursorAgentId?.startsWith("bc-")) {
      return;
    }

    if (args.reused) {
      await touchCursorTaskSession(
        sb,
        args.tenantId,
        args.cursorAgentId,
        "running",
      );
      console.log(
        `[cursor-mcp] session_touch session_id=${args.cursorAgentId} tool=${args.tool}`,
      );
      return;
    }

    const displayName =
      args.displayName ||
      cursorSessionDisplayName({
        taskTitle: args.taskTitle,
        requestText: args.requestText,
        sourceTool: args.tool,
      });
    await trackCursorTaskSession(sb, {
      tenantId: args.tenantId,
      cursorAgentId: args.cursorAgentId,
      sessionUrl: args.sessionUrl,
      displayName,
      taskTitle: args.taskTitle || args.requestText,
      humanTaskId: args.humanTaskId || null,
      sourceTool: args.tool,
      appEnv: resolveAppEnv(),
    });
    console.log(
      `[cursor-mcp] new_background_agent tracked session_id=${args.cursorAgentId} name="${displayName}"`,
    );
  } catch (e) {
    console.error("[cursor-mcp] logDispatch failed:", (e as any)?.message ?? e);
  }
}
