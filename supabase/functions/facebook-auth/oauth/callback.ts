import {
  centralCallbackUrl,
  facebookCredentials,
  htmlResponse,
} from "../context.ts";
import { missingFacebookPermissions } from "../granted-permissions.ts";
import type { ActionContext } from "../handler.ts";
import { facebookErrorPage } from "./error-page.ts";
import { allManagedPages, grantedPermissions } from "./pages.ts";
import { saveConnection } from "./save-connection.ts";
import { takeOAuthState } from "./state.ts";
import { exchangeCode, longLivedToken } from "./tokens.ts";

/** Facebook's browser redirect: saves the connection and sends the user back to the app. */
export async function oauthCallback({
  url,
  supabase,
  supabaseUrl,
}: ActionContext): Promise<Response> {
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const error = url.searchParams.get("error");
  const errorDescription = url.searchParams.get("error_description");

  if (error) {
    console.error("Facebook OAuth error:", error, errorDescription);
    return htmlResponse(
      `<html><body><script>window.location.href = '/?facebook_error=${encodeURIComponent(errorDescription || error)}';</script></body></html>`,
    );
  }
  if (!code || !state) {
    return htmlResponse(
      "<html><body><h1>Error: Missing code or state</h1></body></html>",
    );
  }

  const stored = await takeOAuthState(supabase, state);
  if (!stored) {
    return htmlResponse(
      "<html><body><h1>Error: Invalid or expired state</h1></body></html>",
    );
  }
  const { frontend_redirect_uri } = stored.value;

  const credentials = facebookCredentials();
  if (!credentials) {
    return htmlResponse(
      "<html><body><h1>Error: Facebook integration not configured</h1></body></html>",
    );
  }

  // Facebook requires the same redirect_uri for the exchange as for the login.
  const short = await exchangeCode(
    credentials,
    centralCallbackUrl(supabaseUrl),
    code,
  );
  if (!short.ok) {
    console.error("Token exchange error:", short.data);
    return facebookErrorPage(
      frontend_redirect_uri,
      short.data.error?.message || "Failed to exchange code for token",
    );
  }
  const { finalToken, finalExpiry } = await longLivedToken(
    credentials,
    short.data,
  );

  const missingPermissions = missingFacebookPermissions(
    await grantedPermissions(finalToken),
  );
  if (missingPermissions.length > 0) {
    return facebookErrorPage(
      frontend_redirect_uri,
      `Missing Facebook permissions: ${missingPermissions.join(", ")}. Connect again and allow them.`,
    );
  }

  const allPages = await allManagedPages(finalToken);
  const saved = await saveConnection(
    supabase,
    stored,
    finalToken,
    finalExpiry,
    allPages,
  );
  if (!saved) {
    return facebookErrorPage(
      frontend_redirect_uri,
      "Could not save the Facebook connection. Try again.",
    );
  }

  const redirectUrl = new URL(frontend_redirect_uri || "/");
  redirectUrl.searchParams.set("facebook_success", "true");
  redirectUrl.searchParams.set("pages_count", allPages.length.toString());
  return new Response(null, {
    status: 302,
    headers: { Location: redirectUrl.toString() },
  });
}
