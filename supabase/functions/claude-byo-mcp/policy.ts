// Pure rules of the AIOS × Claude connector: which Carmen tools a client's Claude may call,
// how a bearer token becomes a hash, and what the PA memory tools accept.

// Read-only tools only. Anything not listed here is refused, whatever the client asks for.
export const BYO_READ_TOOLS: ReadonlySet<string> = new Set([
  "list_leads",
  "list_clients",
  "get_client_info",
  "list_tasks",
  "search_tasks",
  "get_dashboard_stats",
  "get_latest_campaign_pulse",
  "list_updates",
  "search_entities",
  "get_recent_inbound_messages",
]);

export const PA_MEMORY_TOOLS = ["pa_memory_read", "pa_memory_write"] as const;

export const PA_MEMORY_KEY_RE = /^[a-z0-9_./-]{1,128}$/;
export const PA_MEMORY_MAX_CHARS = 16384;

export function isAllowedReadTool(name: string): boolean {
  return BYO_READ_TOOLS.has(name);
}

/**
 * What a token may call: 'read' keeps the allowlist above; 'write' takes every tool run-ai-agent
 * offers the token's user (role-scoped, blocked tools removed, sensitive ones queued there).
 */
export type TokenScope = "read" | "write";

export function tokenScope(value: unknown): TokenScope {
  return value === "write" ? "write" : "read";
}

/** Whether a tool that run-ai-agent offers this user may be listed or called for the scope. */
export function isToolInScope(name: string, scope: TokenScope): boolean {
  return scope === "write" || isAllowedReadTool(name);
}

/** A PA memory tool the scope may use: pa_memory_write needs a write token. */
export function isPaMemoryTool(name: string, scope: TokenScope): boolean {
  if (name === "pa_memory_write") {
    return scope === "write";
  }
  return (PA_MEMORY_TOOLS as ReadonlyArray<string>).includes(name);
}

export function bearerFromHeader(header: string | null): string {
  const m = (header || "").match(/^Bearer\s+(.+)$/i);
  return m?.[1]?.trim() || "";
}

export async function sha256Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(text),
  );
  return Array.from(new Uint8Array(buf), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}

export type MemoryWrite = { key: string; content: string };

export function parseMemoryWrite(
  args: Record<string, unknown>,
): MemoryWrite | { error: string } {
  const key = typeof args.key === "string" ? args.key : "";
  const content = typeof args.content === "string" ? args.content : "";
  if (!PA_MEMORY_KEY_RE.test(key)) {
    return { error: "key must be 1-128 chars of a-z 0-9 _ . / -" };
  }
  if (content.length > PA_MEMORY_MAX_CHARS) {
    return { error: `content is over ${PA_MEMORY_MAX_CHARS} characters` };
  }
  return { key, content };
}

export const PA_MEMORY_TOOL_DEFS = [
  {
    name: "pa_memory_read",
    description:
      "Read the PA's lasting memory for this organization. Without a key, lists all keys with their content.",
    inputSchema: {
      type: "object",
      properties: { key: { type: "string" } },
    },
  },
  {
    name: "pa_memory_write",
    description:
      "Save or replace one memory note (a subject key such as 'preferences') for this organization.",
    inputSchema: {
      type: "object",
      properties: { key: { type: "string" }, content: { type: "string" } },
      required: ["key", "content"],
    },
  },
];

/** The PA memory tools listed for a scope. */
export function paMemoryToolDefs(
  scope: TokenScope,
): typeof PA_MEMORY_TOOL_DEFS {
  return PA_MEMORY_TOOL_DEFS.filter((t) => isPaMemoryTool(t.name, scope));
}

/** Tokens AIOS issues itself (claude_mcp_token_issue); anything else is treated as an OAuth JWT. */
export function isStaticToken(token: string): boolean {
  return token.startsWith("aiosc_");
}

/**
 * A key passed in the URL can leak through logs and links, so it is never more than read. Write
 * needs the key in a header, or an OAuth sign-in.
 */
export function scopeForKeySource(
  scope: TokenScope,
  fromUrl: boolean,
): TokenScope {
  return fromUrl ? "read" : scope;
}

/** One string claim of a JWT payload, without checking the signature (the caller verifies it). */
export function jwtClaim(token: string, name: string): string | null {
  const part = token.split(".")[1];
  if (!part) {
    return null;
  }
  try {
    const json = atob(part.replace(/-/g, "+").replace(/_/g, "/"));
    const value = (JSON.parse(json) as Record<string, unknown>)[name];
    return typeof value === "string" && value ? value : null;
  } catch (e) {
    console.warn("[claude-byo-mcp] unreadable token payload", e);
    return null;
  }
}

/** Role the token hook gives OAuth tokens (20261211234500); no database role has this name. */
export const OAUTH_TOKEN_ROLE = "claude_oauth_no_db";

/** client_id of an OAuth token the hook contained, or null (plain sessions, uncontained tokens). */
export function containedOAuthClient(token: string): string | null {
  const clientId = jwtClaim(token, "client_id");
  return clientId && jwtClaim(token, "role") === OAUTH_TOKEN_ROLE
    ? clientId
    : null;
}
