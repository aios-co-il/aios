// Data access of claude-byo-mcp: Carmen's tools through run-ai-agent, and the
// caller's own PA memory. The org and user always come from the resolved caller (Ctx, ./auth.ts).
import {
  isToolInScope,
  paMemoryToolDefs,
  parseMemoryWrite,
  type TokenScope,
} from "./policy.ts";
import { UPLOAD_FILE_TOOL } from "./file-tools.ts";

export const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const TOOLS_TTL_MS = 5 * 60_000;

export type Ctx = { tenantId: string; userId: string; scope: TokenScope };

type AgentTool = {
  name?: unknown;
  description?: unknown;
  parameters?: unknown;
};
type McpTool = { name: string; description: string; inputSchema: unknown };
type DirectReply = {
  tools?: Array<AgentTool>;
  result?: unknown;
  error?: unknown;
};

export const restHeaders = {
  apikey: SERVICE_KEY,
  Authorization: `Bearer ${SERVICE_KEY}`,
  "Content-Type": "application/json",
};

export async function runDirect(
  ctx: Ctx,
  direct: Record<string, unknown>,
): Promise<DirectReply> {
  const res = await fetch(`${SUPABASE_URL}/functions/v1/run-ai-agent`, {
    method: "POST",
    headers: restHeaders,
    body: JSON.stringify({
      tenant_id: ctx.tenantId,
      user_id: ctx.userId,
      direct_tool: { ...direct, caller: "claude-byo" },
    }),
  });
  const data = (await res.json().catch((e) => {
    console.error("[claude-byo-mcp] run-ai-agent body", e);
    return {};
  })) as DirectReply;
  if (!res.ok) {
    throw new Error(String(data?.error || `run-ai-agent ${res.status}`));
  }
  return data;
}

/** What a member's own Claude must know about a tool that Carmen's own description leaves out. */
const TOOL_HINTS: Record<string, string> = {
  send_whatsapp_via_gateway:
    `[In files you may also pass the "file" value from ${UPLOAD_FILE_TOOL} or of a picture you ` +
    "received. For the same message to more than 3 people call send_whatsapp_list once: past 30 " +
    "sends an hour each single message waits for its own approval.] ",
  create_agent_task:
    "[Use this for every 'remind me' request, instead of a timer or alarm on the phone, unless they " +
    "asked for it to ring on the phone or named a sound (ring_phone_reminder, if you have it): AIOS sends " +
    "the reminder at that time to the user's own WhatsApp chat with you, with no approval, also as " +
    'a voice note if they last wrote by voice. Pass task_skills ["reminder"], and in description ' +
    "the exact words to send them, with their own title for each reminder. Confirm the time only " +
    "from the answer's scheduled_at_israel; if that or reminder_phone is empty the reminder will not " +
    "arrive (no reminder_phone: their WhatsApp chat with you is not connected, or " +
    "they wrote to you from two chats in the last two hours), so tell them.] ",
};

// run-ai-agent builds the tool list per org and user role, so the cache is per org, user and scope.
const toolsCache = new Map<string, { at: number; tools: Array<McpTool> }>();

export async function listTools(ctx: Ctx): Promise<Array<unknown>> {
  const cacheKey = `${ctx.tenantId}:${ctx.userId}:${ctx.scope}`;
  let cached = toolsCache.get(cacheKey);
  if (!cached || Date.now() - cached.at >= TOOLS_TTL_MS) {
    const data = await runDirect(ctx, { action: "list" });
    const tools = (data.tools || [])
      .filter((t) => isToolInScope(String(t.name), ctx.scope))
      .map((t) => ({
        name: String(t.name),
        description:
          (t.requires_approval
            ? "[queued for your organization's approval] "
            : "") +
          (TOOL_HINTS[String(t.name)] ?? "") +
          String(t.description || ""),
        inputSchema: t.parameters || { type: "object", properties: {} },
      }));
    cached = { at: Date.now(), tools };
    toolsCache.set(cacheKey, cached);
  }
  return [...cached.tools, ...paMemoryToolDefs(ctx.scope)];
}

/** Reads or saves the caller's own notes: another member's Claude never sees or replaces them. */
export async function memoryTool(
  ctx: Ctx,
  name: string,
  args: Record<string, unknown>,
): Promise<unknown> {
  if (name === "pa_memory_read") {
    const key = typeof args.key === "string" ? args.key : "";
    const filter = key ? `&key=eq.${encodeURIComponent(key)}` : "";
    const owner = `tenant_id=eq.${encodeURIComponent(ctx.tenantId)}&user_id=eq.${encodeURIComponent(ctx.userId)}`;
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/tenant_pa_memory?select=key,content,updated_at&${owner}${filter}&order=key&limit=200`,
      { headers: restHeaders },
    );
    if (!res.ok) {
      throw new Error(`memory read ${res.status}`);
    }
    return await res.json();
  }
  const parsed = parseMemoryWrite(args);
  if ("error" in parsed) {
    console.warn(`[claude-byo-mcp] memory write refused: ${parsed.error}`);
    return { error: parsed.error };
  }
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/tenant_pa_memory?on_conflict=tenant_id,user_id,key`,
    {
      method: "POST",
      headers: {
        ...restHeaders,
        Prefer: "resolution=merge-duplicates,return=minimal",
      },
      body: JSON.stringify({
        tenant_id: ctx.tenantId,
        user_id: ctx.userId,
        key: parsed.key,
        content: parsed.content,
        updated_by: ctx.userId,
      }),
    },
  );
  if (!res.ok) {
    throw new Error(`memory write ${res.status}`);
  }
  return { ok: true, key: parsed.key };
}
