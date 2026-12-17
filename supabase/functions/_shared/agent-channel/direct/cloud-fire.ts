import type { CloudDirectProvider, SendContext } from "../types.ts";
import { createCloudAgent, type CloudAgentResult } from "../cursor-api.ts";
import { fireGrokBotWebhook, type GrokWebhookAuth } from "../grok-webhook.ts";
import type { serviceClient } from "../store.ts";
import { clip } from "./clip.ts";
import { envNameFor, modelIdFor } from "./cloud-config.ts";
import { deliverToOpenCloudChat } from "./open-chat.ts";

/** Hands the prompt to the provider: Grok's webhook, an open Cursor chat, or a new cloud agent. */
export async function fireCloudAgent(args: {
  ctx: SendContext;
  provider: CloudDirectProvider;
  prompt: string;
  sb: ReturnType<typeof serviceClient>;
  apiKey: string;
  externalSessionId?: string | null;
  grok: {
    webhook: boolean;
    url: string;
    key: string;
    auth?: GrokWebhookAuth | null;
  };
  options?: {
    allowCreate?: boolean;
    autoCreatePR?: boolean;
    sessionMetadata?: Record<string, unknown>;
  };
}): Promise<CloudAgentResult> {
  const { ctx, provider, prompt, sb, apiKey, options } = args;
  const grokWebhook = args.grok.webhook;
  const grokWebhookUrl = args.grok.url;
  const grokWebhookKey = args.grok.key;
  const modelId = modelIdFor(provider);
  const name = `AIOS ${provider} · ${ctx.content.slice(0, 40)}`;
  const envName = envNameFor(provider);

  let fired: CloudAgentResult;
  if (provider === "grok" && grokWebhook) {
    const agentMeta = (
      options?.sessionMetadata as
        { whatsapp_agent?: { display_label?: string } } | undefined
    )?.whatsapp_agent;
    const persona = agentMeta?.display_label?.trim();
    const personaBlock = persona
      ? `You are "${persona}" on WhatsApp — answer only in that persona and thread. ` +
        `Do not continue unrelated tasks from other agents or chats. `
      : "";
    const delivered = await fireGrokBotWebhook({
      url: grokWebhookUrl,
      key: args.grok.auth ? undefined : grokWebhookKey,
      auth: args.grok.auth ?? undefined,
      task: ctx.content,
      context:
        prompt +
        `\n${personaBlock}` +
        "You are Grok Bot on WhatsApp. Reply in the same chat. " +
        "Do NOT call ask_carmen. Use reply_to_aios_session or the HTTP callback above.",
    });
    fired = { id: delivered.id, url: delivered.url, reused: true };
  } else if (provider === "cursor") {
    fired = await deliverToOpenCloudChat({
      apiKey,
      sb,
      tenantId: ctx.tenantId,
      provider,
      sessionId: args.externalSessionId,
      prompt: clip(prompt),
      name,
      modelId,
      envName,
      allowCreate: options?.allowCreate,
      autoCreatePR: options?.autoCreatePR,
    });
  } else {
    fired = await createCloudAgent({
      apiKey,
      promptText: clip(prompt),
      name,
      modelId: modelId || undefined,
      envName,
    });
  }
  return fired;
}
