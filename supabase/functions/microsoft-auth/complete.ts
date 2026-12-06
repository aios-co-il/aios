// The `complete` step: exchange the code the signed-in user's own connect
// returned (complete-request.ts) and store the tokens.
import { refuseFormerMember } from "../_shared/google-oauth/connect-handoff.ts";
import { serviceClient } from "../_shared/supabase-clients.ts";
import type { CompleteRefusal, CompleteRequest } from "./complete-request.ts";
import {
  accountFromIdToken,
  exchangeCode,
  type MicrosoftOAuthConfig,
} from "./graph-oauth.ts";

/** Exchanges the code and stores the tokens for the state's user and tenant, unless the user left the tenant. */
export async function completeConnection(
  config: MicrosoftOAuthConfig,
  request: CompleteRequest,
): Promise<CompleteRefusal | null> {
  const { userId, tenantId } = request.state;
  const refusal = await refuseFormerMember(tenantId, userId);
  if (refusal) {
    return { status: 403, error: refusal.error };
  }
  const tokens = await exchangeCode(config, request.code, request.codeVerifier);
  const account = accountFromIdToken(tokens.idToken);
  const { error } = await serviceClient().from("microsoft_tokens").upsert(
    {
      user_id: userId,
      tenant_id: tenantId,
      access_token: tokens.accessToken,
      refresh_token: tokens.refreshToken,
      expires_at: tokens.expiresAt.toISOString(),
      scopes: tokens.scope,
      microsoft_email: account.email,
      ms_tenant_id: account.msTenantId,
      account_type: account.accountType,
      last_refresh_error: null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id" },
  );
  if (error) {
    throw error;
  }
  return null;
}
