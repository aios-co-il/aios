/**
 * Cursor Cloud Agents HTTP helpers: auth headers, retrying fetch and response parsing. The one
 * copy every Cursor caller imports (agent channel, cursor-mcp, grok-mcp, goals, creative).
 */

function cursorAuthHeaders(
  apiKey: string,
  basic = false,
): Record<string, string> {
  return {
    Authorization: basic ? `Basic ${btoa(`${apiKey}:`)}` : `Bearer ${apiKey}`,
    "Content-Type": "application/json",
    Accept: "application/json",
    "User-Agent": "aios-cursor/1.0",
  };
}

/** Fetch a Cursor API URL, retrying once with Basic auth on 401/403. */
export async function cursorFetch(
  apiKey: string,
  url: string,
  init: RequestInit,
): Promise<Response> {
  let resp = await fetch(url, {
    ...init,
    headers: { ...cursorAuthHeaders(apiKey, false), ...(init.headers || {}) },
  });
  if (resp.status === 401 || resp.status === 403) {
    resp = await fetch(url, {
      ...init,
      headers: { ...cursorAuthHeaders(apiKey, true), ...(init.headers || {}) },
    });
  }
  return resp;
}

/** Read the agent id and URL from a create or run response. */
export function parseAgentResponse(raw: string): { url: string; id: string } {
  let data: Record<string, unknown> = {};
  try {
    data = JSON.parse(raw);
  } catch {
    /* ignore */
  }
  const agent = (
    data.agent && typeof data.agent === "object" ? data.agent : data
  ) as Record<string, unknown>;
  const id = String(agent.id || data.id || "");
  const url = String(
    agent.url || data.url || (id ? `https://cursor.com/agents/${id}` : ""),
  );
  return { url, id: id || url };
}

/** The readable error message from a Cursor error body. */
export function parseCursorError(raw: string): string {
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
  return detail;
}
