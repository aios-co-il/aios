export type FireResult = {
  url: string;
  id: string;
  reused: boolean;
  delivered?: boolean;
  parallel?: boolean;
  stickyUrl?: string;
};

function cursorAuthHeaders(
  apiKey: string,
  basic = false,
): Record<string, string> {
  return {
    Authorization: basic ? `Basic ${btoa(`${apiKey}:`)}` : `Bearer ${apiKey}`,
    "Content-Type": "application/json",
    Accept: "application/json",
    "User-Agent": "aios-cursor-mcp/1.1",
  };
}

export async function cursorFetch(
  apiKey: string,
  url: string,
  init: RequestInit,
): Promise<Response> {
  const headers = {
    ...cursorAuthHeaders(apiKey, false),
    ...(init.headers || {}),
  };
  let resp = await fetch(url, { ...init, headers });
  if (resp.status === 401 || resp.status === 403) {
    const basicHeaders = {
      ...cursorAuthHeaders(apiKey, true),
      ...(init.headers || {}),
    };
    resp = await fetch(url, { ...init, headers: basicHeaders });
  }
  return resp;
}

export function parseAgentResponse(raw: string): { url: string; id: string } {
  let data: any = {};
  try {
    data = JSON.parse(raw);
  } catch {
    /* ignore */
  }
  const agent = data?.agent || data;
  const id = String(agent?.id || data?.id || "");
  const url = String(
    agent?.url ||
      data?.url ||
      (id ? `https://cursor.com/agents/${id}` : "") ||
      "(agent created)",
  );
  return { url, id: id || url };
}
