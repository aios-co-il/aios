import type { DbClient } from "../_shared/supabase-clients.ts";
import type { Tables } from "../_shared/database.types.ts";
import { gmailGoogleClient } from "../_shared/google-oauth/google-client.ts";
import { refreshGoogleAccessToken } from "../_shared/google-oauth/refresh-access-token.ts";

/** Reuse a valid Gmail access token or refresh and persist its replacement. */
export async function refreshTokenIfNeeded(
  supabaseService: DbClient,
  tokenData: Tables<"gmail_tokens">,
): Promise<string> {
  const expiresAt = new Date(tokenData.expires_at);
  if (expiresAt > new Date(Date.now() + 60000)) {
    return tokenData.access_token;
  }

  const { clientId, clientSecret } = gmailGoogleClient();

  const res = await refreshGoogleAccessToken(
    { clientId, clientSecret },
    tokenData.refresh_token,
  );

  const tokens = res.data;
  const refreshedToken = tokens.access_token;
  if (!refreshedToken) {
    throw new Error("Token refresh failed");
  }

  const newExpires = new Date(Date.now() + Number(tokens.expires_in) * 1000);
  await supabaseService
    .from("gmail_tokens")
    .update({
      access_token: refreshedToken,
      expires_at: newExpires.toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("user_id", tokenData.user_id);

  return refreshedToken;
}
