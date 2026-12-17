import { thrownMessage } from "../_shared/carmen-tools/error.ts";
import { normalizeHistory } from "./carmen/history.ts";
import { invokeCarmen } from "./carmen/invoke.ts";
import { logDispatch } from "./carmen/log-dispatch.ts";

export type CarmenArguments = {
  message?: unknown;
  context?: unknown;
  conversation_id?: unknown;
  conversation_history?: unknown;
};
// Runs one MCP tool call: ask_carmen asks Carmen, logs the dispatch and
// returns her reply with the tools used and the conversation id.

/** Run the named tool with the existing caller scope and field coercions. */
export async function handleToolCall(
  name: string,
  args: CarmenArguments,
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

  try {
    const result = await invokeCarmen({
      message,
      tenantId: ctx.tenantId,
      userId: ctx.userId,
      context,
      conversationId,
      conversationHistory,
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
    return `${result.output}${toolsLine}${convLine}`;
  } catch (e) {
    const errMsg = String(thrownMessage(e) ?? e);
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
