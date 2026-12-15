import {
  CARMEN_MCP_STREAMABLE_URL,
  CURSOR_MCP_STREAMABLE_URL,
  MAX_TEXT,
} from "./config.ts";

export type FireResult = {
  url: string;
  id: string;
  reused: boolean;
  viaWebhook?: boolean;
  delivered?: boolean;
  parallel?: boolean;
  stickyUrl?: string;
};

export function webhookConfig(): { url: string; key: string } | null {
  const url = String(Deno.env.get("GROK_BOT_WEBHOOK_URL") || "").trim();
  const key = String(Deno.env.get("GROK_BOT_WEBHOOK_KEY") || "").trim();
  if (!url || !key) {
    return null;
  }
  return { url, key };
}

export function replyViaChannel(raw: unknown): "carmen" | "cursor" {
  return String(raw || "")
    .trim()
    .toLowerCase() === "cursor"
    ? "cursor"
    : "carmen";
}

export function replyInstructions(
  channel: "carmen" | "cursor",
  sessionId?: string,
): string {
  if (channel === "cursor") {
    const sid = String(
      sessionId || Deno.env.get("GROK_DIRECT_AGENT_ID") || "",
    ).trim();
    const sessionLine = sid.startsWith("bc-")
      ? `reply_to_bc_id: ${sid}. Call reply_to_cursor_session({ session_id: "${sid}", message: "<your reply>" }).`
      : `Call reply_to_cursor_session with the session_id (bc-…) from this webhook.`;
    return (
      `Grok Bot Direct (like Carmen Direct): reply IN THE SAME Cursor chat — do NOT call ask_cursor ` +
      `(that opens a new agent). Use cursor-mcp tool reply_to_cursor_session at ${CURSOR_MCP_STREAMABLE_URL} ` +
      `(Authorization Bearer GROK_CURSOR_MCP_BEARER). ${sessionLine} Do NOT use ask_carmen.`
    );
  }
  return (
    `Reply to Carmen when finished via carmen-mcp ask_carmen at ${CARMEN_MCP_STREAMABLE_URL} ` +
    `(Streamable HTTP /mcp, Authorization Bearer CARMEN_MCP_BEARER).`
  );
}

export async function fireGrokWebhook(
  task: string,
  context: string,
  opts?: {
    tool?: string;
    tenantId?: string | null;
    replyVia?: "carmen" | "cursor";
    sessionId?: string;
  },
): Promise<FireResult> {
  const cfg = webhookConfig();
  if (!cfg) {
    throw new Error(
      "Grok Bot webhook is not configured (set GROK_BOT_WEBHOOK_URL and GROK_BOT_WEBHOOK_KEY).",
    );
  }
  const trimmedTask = task.trim();
  if (!trimmedTask) {
    throw new Error("Grok Bot webhook requires a non-empty task.");
  }

  const contextParts: Array<string> = [];
  if (opts?.tool) {
    contextParts.push(`tool: ${opts.tool}`);
  }
  if (opts?.tenantId) {
    contextParts.push(`tenant_id: ${opts.tenantId}`);
  }
  contextParts.push(
    replyInstructions(opts?.replyVia ?? "carmen", opts?.sessionId),
  );
  if (context.trim()) {
    contextParts.push(context.trim());
  }
  const payload = {
    task:
      trimmedTask.length > MAX_TEXT
        ? trimmedTask.slice(0, MAX_TEXT)
        : trimmedTask,
    context: contextParts.join("\n\n"),
  };

  const resp = await fetch(cfg.url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${cfg.key}`,
      "Content-Type": "application/json",
      Accept: "application/json",
      "User-Agent": "aios-grok-mcp/1.1",
    },
    body: JSON.stringify(payload),
  });
  const raw = await resp.text();
  if (!resp.ok) {
    let detail = raw.slice(0, 500);
    try {
      detail =
        JSON.parse(raw)?.error?.message || JSON.parse(raw)?.message || detail;
    } catch {
      /* keep */
    }
    throw new Error(`Grok Bot webhook ${resp.status}: ${detail}`);
  }

  let id = `webhook-${Date.now()}`;
  try {
    const data = JSON.parse(raw);
    id = String(data?.id || data?.runId || data?.dispatchId || id);
  } catch {
    /* empty body is fine */
  }

  return {
    id,
    url: `(Grok Bot automation — reply via ${opts?.replyVia === "cursor" ? "reply_to_cursor_session" : "ask_carmen"} when done)`,
    reused: false,
    viaWebhook: true,
  };
}
