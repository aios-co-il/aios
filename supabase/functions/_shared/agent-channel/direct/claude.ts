import type { SendContext, SendResult } from "../types.ts";
import { acceptedMessageFor, capabilitiesForProvider } from "../logic.ts";
import { mintCallbackToken } from "../hmac.ts";
import { buildCallbackInstructions } from "../prompts.ts";
import {
  completeSession,
  logChannelAction,
  serviceClient,
  upsertRunningSession,
} from "../store.ts";
import { sendEnv } from "../brain-env.ts";
import {
  continueOpenClaudeSession,
  firstClaudePrompt,
} from "./claude-followup.ts";
import { openClaudeSession } from "./claude-routine.ts";

export async function launchClaude(
  ctx: SendContext,
  extraPrompt?: string,
  options?: { sessionMetadata?: Record<string, unknown> },
): Promise<SendResult> {
  const env = await sendEnv(ctx);
  const routineId = env.CLAUDE_ROUTINE_ID || "";
  const routineToken = env.CLAUDE_ROUTINE_TOKEN || "";
  if (!routineId || !routineToken) {
    throw new Error(
      "Claude Direct is not configured (CLAUDE_ROUTINE_ID / CLAUDE_ROUTINE_TOKEN).",
    );
  }

  const sb = serviceClient();
  const session = await upsertRunningSession(sb, {
    tenant_id: ctx.tenantId,
    conversation_id: ctx.conversationId,
    brain_route_id: ctx.route.id,
    provider: "claude",
    status: "running",
    metadata: options?.sessionMetadata,
  });
  const token = await mintCallbackToken({
    sessionId: session.id,
    conversationId: ctx.conversationId,
    tenantId: ctx.tenantId,
  });
  const callback = buildCallbackInstructions({
    origin: "claude",
    conversationId: ctx.conversationId,
    sessionId: session.id,
    tenantId: ctx.tenantId,
    token,
  });
  const scope = { tenantId: ctx.tenantId, conversationId: ctx.conversationId };

  // A one-off prompt (a parliament seat, a meeting summary) always gets its own session.
  const continuedIn = extraPrompt
    ? null
    : await continueOpenClaudeSession({
        sb,
        env,
        scope,
        ctx,
        callback,
      }).catch(async (error) => {
        await completeSession(sb, session.id, "failed");
        throw error;
      });
  const url = continuedIn
    ? `https://claude.ai/code/${continuedIn}`
    : await openClaudeSession({
        sb,
        scope,
        sessionId: session.id,
        routineId,
        routineToken,
        reusable: !extraPrompt,
        prompt: (extraPrompt || (await firstClaudePrompt(sb, ctx))) + callback,
      });

  await upsertRunningSession(sb, {
    tenant_id: ctx.tenantId,
    conversation_id: ctx.conversationId,
    brain_route_id: ctx.route.id,
    provider: "claude",
    external_session_id: url || session.id,
    external_url: url || null,
    status: "running",
    metadata: options?.sessionMetadata,
  });
  await logChannelAction(sb, {
    tenantId: ctx.tenantId,
    agentId: ctx.agentId,
    action: "channel_send_claude",
    details: {
      conversation_id: ctx.conversationId,
      session_id: session.id,
      external_url: url,
      continued: Boolean(continuedIn),
    },
  });
  return {
    ok: true,
    kind: "claude",
    conversation_id: ctx.conversationId,
    session_id: session.id,
    status: "waiting_external",
    stream: false,
    accepted_message: acceptedMessageFor("claude", url, {
      reused: Boolean(continuedIn),
    }),
    external_url: url || null,
    capabilities: capabilitiesForProvider("claude"),
  };
}
