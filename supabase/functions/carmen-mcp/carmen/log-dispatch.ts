import { thrownMessage } from "../../_shared/carmen-tools/error.ts";
import { sb } from "../config.ts";

// Records each ask_carmen call in carmen_mcp_dispatches for the tenant;
// a failed insert is logged and never fails the call.

export async function logDispatch(args: {
  tenantId: string;
  tool: string;
  requestText: string;
  context: string;
  conversationId: string | null;
  toolsUsed: Array<string>;
  status: string;
  error?: string;
}): Promise<void> {
  try {
    await sb()
      .from("carmen_mcp_dispatches")
      .insert({
        tenant_id: args.tenantId,
        tool: args.tool,
        request_text: args.requestText,
        context: args.context || null,
        conversation_id: args.conversationId,
        tools_used: args.toolsUsed.length ? args.toolsUsed : null,
        status: args.status,
        error: args.error || null,
      });
  } catch (e) {
    console.error("[carmen-mcp] logDispatch failed:", thrownMessage(e) ?? e);
  }
}
