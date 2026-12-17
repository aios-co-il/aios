import type { ClaudeToolArguments } from "./input.ts";
import { fireRoutine, resolveRoutine } from "../routine.ts";
import { logDispatch, recentDispatchContext } from "../dispatch-context.ts";
import { dispatchedReply, teachingBlock } from "../teaching.ts";
import { dispatchDevTaskOnce, duplicateReply } from "../dev-dispatch-guard.ts";
import { serviceClient } from "../../_shared/supabase-clients.ts";

/** The request_dev_task tool. */
export async function requestDevTaskTool(
  args: ClaudeToolArguments,
  ctx: { tenantId: string | null; agentId: string | null },
): Promise<string> {
  const task = String(args?.task ?? "").trim();
  if (!task) {
    throw new Error("request_dev_task requires a non-empty 'task'.");
  }
  const { id, token } = resolveRoutine("dev");
  if (!id || !token) {
    throw new Error(
      "Claude dev routine is not configured (set CLAUDE_ROUTINE_ID / CLAUDE_ROUTINE_TOKEN secrets).",
    );
  }
  const branch = String(args?.branch ?? "").trim();
  const context = String(args?.context ?? "").trim();
  const text =
    `[Carmen → Claude · DEV TASK]\n` +
    `Requested by Carmen (AIOS agent), on behalf of David.\n\n` +
    `Task:\n${task}\n` +
    (branch ? `\nBase/target branch: ${branch}\n` : ``) +
    (context ? `\nContext:\n${context}\n` : ``) +
    `\nPlease implement this in the AIOS codebase and open a pull request when done.` +
    (await recentDispatchContext(ctx.tenantId)) +
    teachingBlock(ctx.tenantId, ctx.agentId);
  if (!ctx.tenantId) {
    // No tenant means no dedupe key; dispatch unguarded as before.
    console.warn(
      "[claude-mcp] request_dev_task without tenant: no duplicate guard",
    );
    const url = await fireRoutine(id, token, text);
    await logDispatch({
      tenantId: null,
      agentId: ctx.agentId,
      tool: "request_dev_task",
      requestText: task,
      context,
      branch,
      sessionUrl: url,
    });
    return dispatchedReply(url);
  }
  const outcome = await dispatchDevTaskOnce(
    serviceClient(),
    { tenantId: ctx.tenantId, agentId: ctx.agentId, task, context, branch },
    () => fireRoutine(id, token, text),
  );
  if (outcome.duplicate) {
    return duplicateReply(outcome.sessionUrl);
  }
  return dispatchedReply(outcome.sessionUrl);
}
