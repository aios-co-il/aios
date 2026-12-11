import {
  fireGrokWebhook,
  replyInstructions,
  webhookConfig,
  type FireResult,
} from "./webhook.ts";
import { teachingBlock } from "./dispatch-context.ts";
import { MAX_TEXT, STICKY_ENABLED } from "./config.ts";
import {
  clearStickyAgent,
  getStickyAgentId,
  saveStickyAgent,
} from "./sticky-agent.ts";
import { followUpStickyAgent } from "./sticky-follow-up.ts";
import { createGrokAgent } from "./agent.ts";

export async function fireGrokAgent(
  promptText: string,
  opts?: {
    name?: string;
    startingRef?: string;
    tenantId?: string | null;
    task?: string;
    context?: string;
    tool?: string;
    replyVia?: "carmen" | "cursor";
    sessionId?: string;
  },
): Promise<FireResult> {
  if (webhookConfig()) {
    const task = String(opts?.task || promptText).trim();
    const contextParts: Array<string> = [];
    if (opts?.startingRef) {
      contextParts.push(`branch: ${opts.startingRef}`);
    }
    if (opts?.context) {
      contextParts.push(opts.context);
    }
    if (opts?.name) {
      contextParts.push(`label: ${opts.name}`);
    }
    contextParts.push(
      replyInstructions(opts?.replyVia ?? "carmen", opts?.sessionId),
    );
    contextParts.push(teachingBlock(opts?.tenantId ?? null).trim());
    return fireGrokWebhook(task, contextParts.join("\n\n"), {
      tool: opts?.tool,
      tenantId: opts?.tenantId ?? null,
      replyVia: opts?.replyVia ?? "carmen",
      sessionId: opts?.sessionId,
    });
  }

  const apiKey =
    Deno.env.get("CURSOR_API_KEY") || Deno.env.get("GROK_BOT_API_KEY") || "";
  if (!apiKey) {
    throw new Error(
      "Grok Bot is not configured (set GROK_BOT_WEBHOOK_URL + GROK_BOT_WEBHOOK_KEY, or CURSOR_API_KEY).",
    );
  }
  const text =
    promptText.length > MAX_TEXT ? promptText.slice(0, MAX_TEXT) : promptText;

  if (STICKY_ENABLED) {
    const stickyId = await getStickyAgentId(opts?.tenantId ?? null);
    if (stickyId) {
      const followed = await followUpStickyAgent(apiKey, stickyId, text);
      if (followed?.delivered) {
        await saveStickyAgent(
          opts?.tenantId ?? null,
          followed.id,
          followed.url,
        );
        return followed;
      }
      if (followed && followed.delivered === false) {
        const created = await createGrokAgent(apiKey, text, opts);
        return { ...created, parallel: true, stickyUrl: followed.url };
      }
      await clearStickyAgent(opts?.tenantId ?? null);
    }
  }

  const created = await createGrokAgent(apiKey, text, opts);
  await saveStickyAgent(opts?.tenantId ?? null, created.id, created.url);
  return created;
}
