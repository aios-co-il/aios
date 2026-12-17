/**
 * Opens the WhatsApp gateway module already signed in. A signed-in AIOS user
 * asks for a link; the function mints a one-time Supabase sign-in token for
 * that same user and returns the gateway's /sso address carrying it. The
 * gateway exchanges the token for its own session (verifyOtp), so the user
 * does not sign in again and the two sites never share a refresh token.
 *
 * The token is minted only for the caller's own account, is single-use and
 * short-lived, and travels only back to the caller's browser. Nothing is
 * emailed.
 */
import { corsHeaders } from "../_shared/cors.ts";
import type { requireAuth } from "../_shared/security.ts";
import type { SsoResponse } from "./response.ts";

export type SsoDeps = {
  /** Who the request proved to be (requireAuth); only a signed-in user gets a link. */
  caller: typeof requireAuth;
  /** The gateway's base address (WA_GATEWAY_URL), or "" when it is not configured. */
  gatewayUrl: string;
  /** Active tenant for this SSO handoff (validated membership). */
  resolveTenantId: (
    userId: string,
    requestedTenantId: string | null,
  ) => Promise<string | null>;
  /** Writes app_metadata.tenant_id before minting the magic link. */
  stampTenantId: (userId: string, tenantId: string) => Promise<boolean>;
  /** The email of the AIOS account, read with the service key. */
  emailOf: (userId: string) => Promise<string | null>;
  /** A one-time sign-in token for that email (auth.admin.generateLink magiclink). */
  mintToken: (email: string) => Promise<string | null>;
  /** tenant_id from the client (current /t/<slug>/ route). */
  requestedTenantId: string | null;
};

/** The response to one request. */
export async function handleSso(
  req: Request,
  deps: SsoDeps,
): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return reply({ error: "method_not_allowed" }, 405);
  }

  const caller = await deps.caller(req);
  if (caller?.kind !== "user" || !caller.userId) {
    return reply({ error: "unauthorized" }, 401);
  }

  const base = deps.gatewayUrl.replace(/\/+$/, "");
  if (!base) {
    console.error("[wa-gateway-sso] WA_GATEWAY_URL is not set");
    return reply({ error: "not_configured" }, 500);
  }

  const tenantId = await deps.resolveTenantId(
    caller.userId,
    deps.requestedTenantId,
  );
  if (!tenantId) {
    return reply({ error: "no_tenant" }, 403);
  }

  const stamped = await deps.stampTenantId(caller.userId, tenantId);
  if (!stamped) {
    return reply({ error: "tenant_stamp_failed" }, 502);
  }

  const email = await deps.emailOf(caller.userId);
  if (!email) {
    console.error(`[wa-gateway-sso] no email for user ${caller.userId}`);
    return reply({ error: "no_email" }, 400);
  }

  const token = await deps.mintToken(email);
  if (!token) {
    return reply({ error: "mint_failed" }, 502);
  }

  const url = `${base}/sso?token_hash=${encodeURIComponent(token)}`;
  return reply({ url }, 200);
}

function reply(body: SsoResponse, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });
}
