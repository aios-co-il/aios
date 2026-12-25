import type { CloudDirectProvider, SendContext, SendResult } from "../types.ts";
import { acceptedMessageFor, capabilitiesForProvider } from "../logic.ts";
import { grokUsesExistingWebhook } from "../cloud-errors.ts";
import { cursorApiKey } from "../cursor-api.ts";
import { mintCallbackToken } from "../hmac.ts";
import { buildCallbackInstructions, wrapDirectPrompt } from "../prompts.ts";
import {
  logChannelAction,
  serviceClient,
  upsertRunningSession,
} from "../store.ts";
import { codexOpenAiApiEnabled, runtimeEnv } from "../../carmen-brain-flags.ts";
import { launchCodexViaOpenAiApi } from "../codex-api.ts";
import { sendEnv } from "../brain-env.ts";
import { clip, MAX_TEXT } from "./clip.ts";
import { fireCloudAgent } from "./cloud-fire.ts";
import { grokSharedMemoryContext } from "./grok-memory.ts";
import type { GrokWebhookDestination } from "../whatsapp-direct-types.ts";

export async function launchCloudDirect(
  ctx: SendContext,
  provider: CloudDirectProvider,
  extraPrompt?: string,
  parliament?: { runId: string; round: number },
  options?: {
    sessionMetadata?: Record<string, unknown>;
    callbackIntent?: "default" | "meeting_summary";
    allowCreate?: boolean;
    autoCreatePR?: boolean;
    grokDestination?: GrokWebhookDestination | null;
    /** Add the owner's shared memory for a provider other than Grok, which always gets it. */
    sharedMemory?: boolean;
  },
): Promise<SendResult> {
  if (
    provider === "codex" &&
    codexOpenAiApiEnabled(runtimeEnv()) &&
    !parliament
  ) {
    return launchCodexViaOpenAiApi(ctx);
  }

  // Each brain's keys come from one source: own, shared, or project (home).
  const env = await sendEnv(ctx);
  const customGrok = options?.grokDestination ?? null;
  const grokWebhookUrl = customGrok?.url ?? env.GROK_BOT_WEBHOOK_URL ?? "";
  const grokWebhookKey =
    customGrok?.auth.secret ?? env.GROK_BOT_WEBHOOK_KEY ?? "";
  const grokWebhookAuth = customGrok?.auth ?? null;
  const grokWebhook =
    grokUsesExistingWebhook(grokWebhookUrl, grokWebhookKey) || !!customGrok;
  const apiKey = cursorApiKey(env);
  if (!apiKey && !(provider === "grok" && grokWebhook)) {
    throw new Error(`${provider} is not configured (set CURSOR_API_KEY).`);
  }

  const sb = serviceClient();
  const session = await upsertRunningSession(sb, {
    tenant_id: ctx.tenantId,
    conversation_id: ctx.conversationId,
    brain_route_id: ctx.route.id,
    provider,
    status: "running",
    parliament_run_id: parliament?.runId ?? null,
    parliament_round: parliament?.round ?? null,
    metadata: options?.sessionMetadata,
  });

  const token = await mintCallbackToken({
    sessionId: session.id,
    conversationId: ctx.conversationId,
    tenantId: ctx.tenantId,
  });
  const callback = buildCallbackInstructions({
    origin: provider,
    conversationId: ctx.conversationId,
    sessionId: session.id,
    tenantId: ctx.tenantId,
    token,
    parliamentRound: parliament?.round,
    readOnly: !!parliament,
    callbackIntent: options?.callbackIntent,
  });
  const ownerMemory =
    provider === "grok" || options?.sharedMemory
      ? await grokSharedMemoryContext(sb, ctx.tenantId, ctx.userId)
      : "";
  const prompt =
    clip(
      extraPrompt ||
        wrapDirectPrompt({
          origin: provider,
          userText: ctx.content,
          history: ctx.history,
          attachments: ctx.attachments,
        }),
      MAX_TEXT - callback.length - ownerMemory.length,
    ) +
    ownerMemory +
    callback;

  const fired = await fireCloudAgent({
    ctx,
    provider,
    prompt,
    sb,
    apiKey,
    externalSessionId: session.external_session_id,
    grok: {
      webhook: grokWebhook,
      url: grokWebhookUrl,
      key: grokWebhookKey,
      auth: grokWebhookAuth,
    },
    options,
  });

  const updated = await upsertRunningSession(sb, {
    tenant_id: ctx.tenantId,
    conversation_id: ctx.conversationId,
    brain_route_id: ctx.route.id,
    provider,
    external_session_id: fired.id,
    external_url: fired.url,
    status: "running",
    parliament_run_id: parliament?.runId ?? null,
    parliament_round: parliament?.round ?? null,
    metadata: { reused: fired.reused, ...(options?.sessionMetadata || {}) },
  });

  await logChannelAction(sb, {
    tenantId: ctx.tenantId,
    agentId: ctx.agentId,
    action: `channel_send_${provider}`,
    details: {
      conversation_id: ctx.conversationId,
      session_id: updated.id,
      external_url: fired.url,
      reused: fired.reused,
    },
  });

  return {
    ok: true,
    kind: provider,
    conversation_id: ctx.conversationId,
    session_id: updated.id,
    status: parliament ? "debating" : "waiting_external",
    stream: false,
    accepted_message: acceptedMessageFor(provider, fired.url, {
      reused: fired.reused,
    }),
    external_url: fired.url,
    capabilities: capabilitiesForProvider(provider),
  };
}
