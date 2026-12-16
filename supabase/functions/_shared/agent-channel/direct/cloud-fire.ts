import type { CloudDirectProvider, SendContext } from "../types.ts";
import { createCloudAgent, type CloudAgentResult } from "../cursor-api.ts";
import { fireGrokBotWebhook } from "../grok-webhook.ts";
import type { serviceClient } from "../store.ts";
import { clip } from "./clip.ts";
import { envNameFor, modelIdFor } from "./cloud-config.ts";
import { grokSharedMemoryContext } from "./grok-memory.ts";
import { deliverToOpenCloudChat } from "./open-chat.ts";

/** Hands the prompt to the provider: Grok's webhook, an open Cursor chat, or a new cloud agent. */
export async function fireCloudAgent(args: {
  ctx: SendContext;
  provider: CloudDirectProvider;
  prompt: string;
  sb: ReturnType<typeof serviceClient>;
  apiKey: string;
  externalSessionId?: string | null;
  grok: { webhook: boolean; url: string; key: string };
  options?: { allowCreate?: boolean; autoCreatePR?: boolean };
}): Promise<CloudAgentResult> {
  const { ctx, provider, prompt, sb, apiKey, options } = args;
  const grokWebhook = args.grok.webhook;
  const grokWebhookUrl = args.grok.url;
  const grokWebhookKey = args.grok.key;
  const modelId = modelIdFor(provider);
  const name = `AIOS ${provider} · ${ctx.content.slice(0, 40)}`;
  const envName = envNameFor(provider);

  let fired: CloudAgentResult;
  const grokMemory =
    provider === "grok"
      ? await grokSharedMemoryContext(sb, ctx.tenantId, ctx.userId)
      : "";
  if (provider === "grok" && grokWebhook) {
    const delivered = await fireGrokBotWebhook({
      url: grokWebhookUrl,
      key: grokWebhookKey,
      task: ctx.content,
      context:
        prompt +
        grokMemory +
        "\nYou are Grok Bot Direct in David's Command Center. Reply to David in that chat. " +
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
      promptText: clip(prompt + grokMemory),
      name,
      modelId: modelId || undefined,
      envName,
    });
  }
  return fired;
}
