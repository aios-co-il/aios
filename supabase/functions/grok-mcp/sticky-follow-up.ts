import type { FireResult } from "./webhook.ts";
import { cursorFetch, parseAgentResponse } from "../_shared/cursor/client.ts";

export async function followUpStickyAgent(
  apiKey: string,
  agentId: string,
  promptText: string,
): Promise<FireResult | null> {
  const url = `https://api.cursor.com/v1/agents/${encodeURIComponent(agentId)}/runs`;
  const sessionUrl = `https://cursor.com/agents/${agentId}`;
  for (let attempt = 1; attempt <= 2; attempt++) {
    const resp = await cursorFetch(apiKey, url, {
      method: "POST",
      body: JSON.stringify({ prompt: { text: promptText } }),
    });
    const raw = await resp.text();
    if (resp.ok) {
      const parsed = parseAgentResponse(raw);
      return {
        id: agentId,
        url: parsed.url.includes("/agents/") ? parsed.url : sessionUrl,
        reused: true,
        delivered: true,
      };
    }
    if (resp.status === 409) {
      if (attempt === 1) {
        await new Promise((r) => setTimeout(r, 1500));
      }
      continue;
    }
    if (resp.status === 404 || resp.status === 410 || resp.status === 400) {
      console.warn(
        `[grok-mcp] sticky follow-up ${resp.status}: ${raw.slice(0, 200)}`,
      );
      return null;
    }
    let detail = raw.slice(0, 500);
    try {
      detail =
        JSON.parse(raw)?.error?.message || JSON.parse(raw)?.message || detail;
    } catch {
      /* keep */
    }
    throw new Error(`Grok follow-up ${resp.status}: ${detail}`);
  }
  return {
    id: agentId,
    url: sessionUrl,
    reused: true,
    delivered: false,
  };
}
