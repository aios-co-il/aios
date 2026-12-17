import type { ClaudeToolArguments } from "./input.ts";
import { fireRoutine, resolveRoutine } from "../routine.ts";
import { logDispatch, recentDispatchContext } from "../dispatch-context.ts";
import { teachingBlock } from "../teaching.ts";

/** The ask_claude tool. */
export async function askClaudeTool(
  args: ClaudeToolArguments,
  ctx: { tenantId: string | null; agentId: string | null },
): Promise<string> {
  const request = String(args?.request ?? "").trim();
  if (!request) {
    throw new Error("ask_claude requires a non-empty 'request'.");
  }
  const { id, token } = resolveRoutine("general");
  if (!id || !token) {
    throw new Error(
      "Claude routine is not configured (set CLAUDE_ROUTINE_ID / CLAUDE_ROUTINE_TOKEN secrets).",
    );
  }
  const context = String(args?.context ?? "").trim();
  const text =
    `[Carmen → Claude · REQUEST]\n` +
    `Requested by Carmen (AIOS agent), on behalf of David.\n\n` +
    `${request}\n` +
    (context ? `\nContext:\n${context}\n` : ``) +
    (await recentDispatchContext(ctx.tenantId)) +
    teachingBlock(ctx.tenantId, ctx.agentId);
  const url = await fireRoutine(id, token, text);
  await logDispatch({
    tenantId: ctx.tenantId,
    agentId: ctx.agentId,
    tool: "ask_claude",
    requestText: request,
    context,
    branch: "",
    sessionUrl: url,
  });
  return `✅ Sent your request to Claude. A Claude Code session is now running on it.\nSession: ${url}`;
}
