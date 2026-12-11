import {
  cursorFetch,
  parseAgentResponse,
} from "../../_shared/cursor/client.ts";

/** Send a job to an existing agent; null when the agent is gone, retrying while it is busy (409). */
export async function followUp(
  apiKey: string,
  agentId: string,
  promptText: string,
) {
  const url = `https://api.cursor.com/v1/agents/${encodeURIComponent(agentId)}/runs`;
  for (let attempt = 1; attempt <= 4; attempt++) {
    const resp = await cursorFetch(apiKey, url, {
      method: "POST",
      body: JSON.stringify({ prompt: { text: promptText } }),
    });
    const raw = await resp.text();
    if (resp.ok) {
      const parsed = parseAgentResponse(raw);
      return {
        id: agentId,
        url: parsed.url.includes("/agents/")
          ? parsed.url
          : `https://cursor.com/agents/${agentId}`,
      };
    }
    if (resp.status === 409) {
      await new Promise((resolve) => setTimeout(resolve, 2500 * attempt));
      continue;
    }
    if (resp.status === 404 || resp.status === 410 || resp.status === 400) {
      return null;
    }
    let detail = raw.slice(0, 240);
    try {
      const parsed = JSON.parse(raw) as {
        error?: { message?: string } | string;
        message?: string;
      };
      const nested =
        typeof parsed.error === "object" ? parsed.error?.message : parsed.error;
      detail = String(nested || parsed.message || detail);
    } catch {
      /* keep */
    }
    if (
      resp.status === 402 ||
      resp.status === 429 ||
      /credit|spend|on-demand|usage limit|insufficient|billing|quota/i.test(
        detail,
      )
    ) {
      throw new Error(
        `Cursor follow-up ${resp.status}: Cloud Agent spend/credits (not Pro+ desktop). Enable on-demand at cursor.com/dashboard/spending. ${detail.slice(0, 160)}`,
      );
    }
    throw new Error(`Cursor follow-up ${resp.status}: ${detail}`);
  }
  return { id: agentId, url: `https://cursor.com/agents/${agentId}` };
}
