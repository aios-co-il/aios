import type { SendContext, SendResult } from "../types.ts";
import { acceptedMessageFor, capabilitiesForProvider } from "../logic.ts";
import {
  assertWorkspaceAccessToken,
  triggerWorkspaceAgentRun,
  validateWorkspaceTriggerId,
  workspaceAgentCreds,
  workspaceConversationKey,
  type WorkspaceProvider,
} from "../workspace-agent.ts";
import {
  completeSession,
  logChannelAction,
  serviceClient,
  upsertRunningSession,
} from "../store.ts";
import { sendEnv } from "../brain-env.ts";
import { clip } from "./clip.ts";
import { workspaceRunInput } from "./workspace-input.ts";
import { notConfigured } from "./workspace-missing.ts";

export async function launchChatgpt(ctx: SendContext): Promise<SendResult> {
  return launchWorkspaceAgent(ctx, "chatgpt");
}

export async function launchWorkspaceAgent(
  ctx: SendContext,
  provider: WorkspaceProvider,
  extraPrompt?: string,
  parliament?: { runId: string; round: number },
): Promise<SendResult> {
  const { triggerId, accessToken } = workspaceAgentCreds(
    provider,
    await sendEnv(ctx),
  );
  const sb = serviceClient();
  const conversationKey = workspaceConversationKey(
    provider,
    ctx.conversationId,
  );
  const session = await upsertRunningSession(sb, {
    tenant_id: ctx.tenantId,
    conversation_id: ctx.conversationId,
    brain_route_id: ctx.route.id,
    provider,
    conversation_key: conversationKey,
    status: "running",
    parliament_run_id: parliament?.runId ?? null,
    parliament_round: parliament?.round ?? null,
  });

  if (!triggerId || !accessToken) {
    return notConfigured({
      sb,
      ctx,
      provider,
      sessionId: session.id,
      parliament,
    });
  }

  const triggerProblem = validateWorkspaceTriggerId(triggerId);
  if (triggerProblem) {
    await completeSession(sb, session.id, "failed");
    throw new Error(triggerProblem);
  }
  const tokenProblem = assertWorkspaceAccessToken(accessToken);
  if (tokenProblem) {
    await completeSession(sb, session.id, "failed");
    throw new Error(tokenProblem);
  }

  const input = await workspaceRunInput({
    ctx,
    provider,
    sessionId: session.id,
    extraPrompt,
    parliament,
  });

  const triggered = await triggerWorkspaceAgentRun({
    triggerId,
    accessToken,
    conversationKey,
    input: clip(input, 32_000),
    idempotencyKey: ctx.idempotencyKey,
  });
  if (!triggered.ok) {
    await completeSession(sb, session.id, "failed");
    await logChannelAction(sb, {
      tenantId: ctx.tenantId,
      agentId: ctx.agentId,
      action: `channel_send_${provider}`,
      details: {
        conversation_id: ctx.conversationId,
        session_id: session.id,
        http_status: triggered.status,
        input_chars: input.length,
      },
      status: "error",
      error: triggered.error,
    });
    throw new Error(triggered.error);
  }
  const runId = triggered.runId || "";
  const url = triggered.conversationUrl || "";
  await upsertRunningSession(sb, {
    tenant_id: ctx.tenantId,
    conversation_id: ctx.conversationId,
    brain_route_id: ctx.route.id,
    provider,
    conversation_key: conversationKey,
    external_run_id: runId || null,
    external_url: url || null,
    status: "running",
    parliament_run_id: parliament?.runId ?? null,
    parliament_round: parliament?.round ?? null,
  });
  await logChannelAction(sb, {
    tenantId: ctx.tenantId,
    agentId: ctx.agentId,
    action: `channel_send_${provider}`,
    details: {
      conversation_id: ctx.conversationId,
      session_id: session.id,
      run_id: runId,
      url,
    },
  });
  return {
    ok: true,
    kind: provider,
    conversation_id: ctx.conversationId,
    session_id: session.id,
    status: parliament ? "debating" : "waiting_external",
    stream: false,
    accepted_message: acceptedMessageFor(provider, url, { reused: true }),
    external_url: url || null,
    capabilities: capabilitiesForProvider(provider),
  };
}
