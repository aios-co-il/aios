// Runs one MCP tool call: ask_carmen asks Carmen, logs the dispatch and
// returns her reply with the tools used and the conversation id.
import { normalizeHistory } from "./carmen/history.ts";
import { invokeCarmen } from "./carmen/invoke.ts";
import { logDispatch } from "./carmen/log-dispatch.ts";
import { resolveAskCarmenConversation } from "./carmen/conversation-resolve.ts";
import { sb } from "./config.ts";

export async function handleToolCall(
  name: string,
  args: Record<string, any>,
  ctx: { tenantId: string; userId: string },
): Promise<string> {
  if (name !== "ask_carmen") {
    throw new Error(`Unknown tool: ${name}`);
  }

  const message = String(args?.message ?? "").trim();
  if (!message) {
    throw new Error("ask_carmen requires a non-empty 'message'.");
  }
  const context = String(args?.context ?? "").trim();
  const conversationId = String(args?.conversation_id ?? "").trim() || null;
  const conversationHistory = normalizeHistory(args?.conversation_history);

  const resolved = await resolveAskCarmenConversation(sb(), {
    tenantId: ctx.tenantId,
    userId: ctx.userId,
    conversationId,
    conversationHistory,
  });

  try {
    const result = await invokeCarmen({
      message,
      tenantId: ctx.tenantId,
      userId: ctx.userId,
      context,
      conversationId: resolved.conversationId,
      conversationHistory: resolved.conversationHistory,
    });

    await logDispatch({
      tenantId: ctx.tenantId,
      tool: "ask_carmen",
      requestText: message,
      context,
      conversationId: result.conversation_id,
      toolsUsed: result.tools_used,
      status: "ok",
    });

    const toolsLine = result.tools_used.length
      ? `\n\n[tools_used: ${result.tools_used.join(", ")}]`
      : "";
    const convLine = result.conversation_id
      ? `\n\n[conversation_id: ${result.conversation_id}]`
      : "";
    const staleLine = resolved.staleNote
      ? `\n\n[conversation_reset: ${resolved.staleNote}]`
      : "";
    return `${result.output}${toolsLine}${convLine}${staleLine}`;
  } catch (e: any) {
    const errMsg = String(e?.message ?? e);
    await logDispatch({
      tenantId: ctx.tenantId,
      tool: "ask_carmen",
      requestText: message,
      context,
      conversationId: conversationId,
      toolsUsed: [],
      status: "error",
      error: errMsg.slice(0, 1000),
    });
    throw e;
  }
}
