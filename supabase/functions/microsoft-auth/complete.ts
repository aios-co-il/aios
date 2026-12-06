// The `complete` step: exchange the code the signed-in user's own connect
// returned (complete-request.ts) and store the tokens.
import { refuseFormerMember } from "../_shared/google-oauth/connect-handoff.ts";
import { serviceClient } from "../_shared/supabase-clients.ts";
import type { CompleteRefusal } from "../_shared/google-oauth/connect-handoff.ts";
import type { MicrosoftCompleteRequest } from "./complete-request.ts";
import {
  accountFromIdToken,
  exchangeCode,
  type MicrosoftOAuthConfig,
} from "./graph-oauth.ts";

/** Exchanges the code and stores the tokens for the state's user and tenant, unless the user left the tenant. */
export async function completeConnection(
  config: MicrosoftOAuthConfig,
  request: MicrosoftCompleteRequest,
): Promise<CompleteRefusal | null> {
  const { userId, tenantId } = request;
  const refusal = await refuseFormerMember(tenantId, userId);
  if (refusal) {
    return refusal;
  }
  const tokens = await exchangeCode(config, request.code, request.codeVerifier);
  const account = accountFromIdToken(tokens.idToken);
  // One call stores the row and puts both tokens in Vault (AIO-330).
  const { error } = await serviceClient().rpc("store_microsoft_connection", {
    p_user_id: userId,
    p_tenant_id: tenantId,
    p_access_token: tokens.accessToken,
    p_refresh_token: tokens.refreshToken,
    p_expires_at: tokens.expiresAt.toISOString(),
    p_scopes: tokens.scope,
    p_microsoft_email: account.email ?? "",
    p_ms_tenant_id: account.msTenantId ?? "",
    p_account_type: account.accountType,
  });
  if (error) {
    throw error;
  }
  return null;
}
