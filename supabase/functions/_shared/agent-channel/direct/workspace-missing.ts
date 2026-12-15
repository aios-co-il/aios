import type { SendContext, SendResult } from "../types.ts";
import { capabilitiesForProvider } from "../logic.ts";
import {
  missingWorkspaceMessage,
  type WorkspaceProvider,
} from "../workspace-agent.ts";
import { logChannelAction, type serviceClient } from "../store.ts";

/** The answer when the workspace agent has no trigger or token: logged, nothing is sent. */
export async function notConfigured(args: {
  sb: ReturnType<typeof serviceClient>;
  ctx: SendContext;
  provider: WorkspaceProvider;
  sessionId: string;
  parliament?: { runId: string; round: number };
}): Promise<SendResult> {
  const { sb, ctx, provider, sessionId, parliament } = args;
  await logChannelAction(sb, {
    tenantId: ctx.tenantId,
    agentId: ctx.agentId,
    action: `channel_send_${provider}`,
    details: { conversation_id: ctx.conversationId, configured: false },
    status: "error",
    error: "missing ChatGPT workspace Work Mode secrets",
  });
  return {
    ok: true,
    kind: provider,
    conversation_id: ctx.conversationId,
    session_id: sessionId,
    status: parliament ? "debating" : "waiting_external",
    stream: false,
    accepted_message: missingWorkspaceMessage(provider),
    external_url: null,
    capabilities: capabilitiesForProvider(provider),
  };
}
