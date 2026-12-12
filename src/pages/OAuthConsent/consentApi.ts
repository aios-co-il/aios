import type { OAuthAuthorizationDetails } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

/** What the connected Claude may do in the chosen org (claude-byo-mcp scopes). */
export type ConsentScope = "read" | "write";

export type ConsentTenant = { tenant_id: string; tenant_name: string };

/**
 * Hosts an OAuth client may send the user back to. Only Claude connectors are approved here, so
 * an unknown app that registered itself cannot get a token for AIOS data.
 */
export const CLAUDE_REDIRECT_HOSTS: ReadonlyArray<string> = (
  import.meta.env.VITE_CLAUDE_OAUTH_REDIRECT_HOSTS ?? "claude.ai,claude.com"
)
  .split(",")
  .map((h: string) => h.trim().toLowerCase())
  .filter(Boolean);

/** Whether the request returns to a Claude host over https. */
export function isClaudeRedirect(redirectUri: string): boolean {
  try {
    const url = new URL(redirectUri);
    const host = url.hostname.toLowerCase();
    return (
      url.protocol === "https:" &&
      CLAUDE_REDIRECT_HOSTS.some((h) => host === h || host.endsWith(`.${h}`))
    );
  } catch (error) {
    console.warn("[oauth-consent] unreadable redirect_uri", redirectUri, error);
    return false;
  }
}

export type ConsentRequest =
  | { kind: "details"; details: OAuthAuthorizationDetails }
  | { kind: "redirect"; url: string };

/** The pending authorization, or the address to return to when it was already decided. */
export async function loadConsentRequest(
  authorizationId: string,
): Promise<ConsentRequest> {
  const { data, error } =
    await supabase.auth.oauth.getAuthorizationDetails(authorizationId);
  if (error || !data) {
    throw new Error(error?.message ?? "הבקשה לא נמצאה");
  }
  if ("authorization_id" in data) {
    return { kind: "details", details: data };
  }
  return { kind: "redirect", url: data.redirect_url };
}

/** The signed-in user's orgs where AIOS × Claude is on. */
export async function loadConsentTenants(): Promise<Array<ConsentTenant>> {
  const { data, error } = await supabase.rpc("claude_oauth_consent_tenants");
  if (error) {
    throw new Error(error.message);
  }
  return data ?? [];
}

/** Records the org and scope for this client, then approves; returns where to send the user. */
export async function approveConsent(
  details: OAuthAuthorizationDetails,
  tenantId: string,
  scope: ConsentScope,
): Promise<string> {
  const { error: grantError } = await supabase.rpc(
    "claude_oauth_grant_record",
    {
      p_tenant_id: tenantId,
      p_client_id: details.client.id,
      p_scope: scope,
    },
  );
  if (grantError) {
    throw new Error(grantError.message);
  }
  const { data, error } = await supabase.auth.oauth.approveAuthorization(
    details.authorization_id,
    { skipBrowserRedirect: true },
  );
  if (error || !data) {
    throw new Error(error?.message ?? "האישור נכשל");
  }
  return data.redirect_url;
}

/** Denies the request; returns where to send the user. */
export async function denyConsent(authorizationId: string): Promise<string> {
  const { data, error } = await supabase.auth.oauth.denyAuthorization(
    authorizationId,
    {
      skipBrowserRedirect: true,
    },
  );
  if (error || !data) {
    throw new Error(error?.message ?? "הדחייה נכשלה");
  }
  return data.redirect_url;
}
