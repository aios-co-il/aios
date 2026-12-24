// Who is calling claude-byo-mcp. Two ways in, and the org always comes from AIOS, never from the
// request:
// - An AIOS token (aiosc_…, claude_mcp_token_issue) in the Authorization header or ?key=. A key
//   in the URL is held to read (scopeForKeySource).
// - An OAuth access token from AIOS's OAuth 2.1 server (Supabase Auth), sent by a claude.ai
//   connector after the user approved it on /oauth/consent. Auth verifies the token; its user
//   and client_id map to the org and scope the user chose there (claude_oauth_grant_resolve).
import { publicFunctionUrl } from "../_shared/public-api/url.ts";
import {
  bearerFromHeader,
  containedOAuthClient,
  isStaticToken,
  scopeForKeySource,
  sha256Hex,
  tokenScope,
} from "./policy.ts";
import { type Ctx, restHeaders, SUPABASE_URL } from "./store.ts";

const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") || "";

type GrantRow = { tenant_id?: string; user_id?: string; scope?: string };

async function rpcRow(
  fn: string,
  body: Record<string, unknown>,
): Promise<GrantRow | null> {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: restHeaders,
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    console.error(`[claude-byo-mcp] ${fn} failed: ${res.status}`);
    return null;
  }
  const rows: unknown = await res.json().catch((e) => {
    console.error(`[claude-byo-mcp] ${fn} body`, e);
    return [];
  });
  return (Array.isArray(rows) ? rows[0] : null) as GrantRow | null;
}

function toCtx(row: GrantRow | null): Ctx | null {
  if (!row?.tenant_id || !row?.user_id) {
    return null;
  }
  return {
    tenantId: row.tenant_id,
    userId: row.user_id,
    scope: tokenScope(row.scope),
  };
}

/** The user of a valid OAuth access token, as Supabase Auth reports it; null when Auth refuses it. */
async function oauthUserId(token: string): Promise<string | null> {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: { apikey: ANON_KEY, Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    console.warn(`[claude-byo-mcp] OAuth token refused by Auth: ${res.status}`);
    return null;
  }
  const user = (await res.json().catch((e) => {
    console.error("[claude-byo-mcp] Auth user body", e);
    return null;
  })) as { id?: string } | null;
  return user?.id || null;
}

async function resolveOAuth(token: string): Promise<Ctx | null> {
  // Only tokens Auth issued to an OAuth client carry client_id, and the token hook gives them a
  // role no database accepts; a plain AIOS session, or an OAuth token without the hook, is refused.
  const clientId = containedOAuthClient(token);
  if (!clientId) {
    console.warn(
      "[claude-byo-mcp] bearer is neither an AIOS token nor a contained OAuth token",
    );
    return null;
  }
  const userId = await oauthUserId(token);
  if (!userId) {
    return null;
  }
  return toCtx(
    await rpcRow("claude_oauth_grant_resolve", {
      p_user_id: userId,
      p_client_id: clientId,
    }),
  );
}

/** The caller of this request, or null (401). */
export async function resolveCaller(
  req: Request,
  url: URL,
): Promise<Ctx | null> {
  const header = bearerFromHeader(req.headers.get("authorization"));
  const fromUrl = !header;
  const token = header || (url.searchParams.get("key") || "").trim();
  if (!token) {
    return null;
  }
  if (!isStaticToken(token)) {
    return fromUrl ? null : await resolveOAuth(token);
  }
  const ctx = toCtx(
    await rpcRow("claude_mcp_token_resolve", {
      p_token_hash: await sha256Hex(token),
    }),
  );
  return ctx && { ...ctx, scope: scopeForKeySource(ctx.scope, fromUrl) };
}

/**
 * This function's public address (the custom domain where there is one); req.url inside the
 * runtime is not the address clients use. Claude refuses a connector whose `resource` below is
 * not the URL the person typed.
 */
const PUBLIC_BASE = publicFunctionUrl("claude-byo-mcp");

/** The path that serves protectedResourceMetadata. */
export const RESOURCE_METADATA_PATH = "/.well-known/oauth-protected-resource";

/** Where an MCP client finds the OAuth server for this resource (RFC 9728). */
export function protectedResourceMetadata(): Record<string, unknown> {
  return {
    resource: `${PUBLIC_BASE}/mcp`,
    // The issuer in Auth's own metadata, which stays on SUPABASE_URL.
    authorization_servers: [`${SUPABASE_URL}/auth/v1`],
    bearer_methods_supported: ["header"],
  };
}

/** The 401 challenge that points an MCP client at the metadata above. */
export const AUTH_CHALLENGE = `Bearer resource_metadata="${PUBLIC_BASE}${RESOURCE_METADATA_PATH}"`;
