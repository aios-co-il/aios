import { callbackUri } from "../../_shared/google-oauth/exchange-code.ts";
import {
  oauthStateSecret,
  signOAuthState,
} from "../../_shared/google-oauth/oauth-state.ts";
import { googleConfig, jsonResponse } from "../context.ts";

/** The Google consent URL for connecting Google Ads, with a signed state. */
export async function getAuthUrl(
  tenantId: string,
  userId: string,
  origin: string | null,
): Promise<Response> {
  const state = await signOAuthState(
    { userId, tenantId, origin, addNew: false },
    oauthStateSecret(),
  );

  const scopes = ["https://www.googleapis.com/auth/adwords"];

  const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authUrl.searchParams.set("client_id", googleConfig().clientId);
  authUrl.searchParams.set(
    "redirect_uri",
    callbackUri("google-ads-auth", "oauth_callback"),
  );
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("scope", scopes.join(" "));
  authUrl.searchParams.set("access_type", "offline");
  authUrl.searchParams.set("prompt", "consent");
  authUrl.searchParams.set("state", state);

  return jsonResponse({ auth_url: authUrl.toString() });
}
