// Meta's OAuth token endpoint: Embedded Signup codes, and short-lived user
// tokens extended to long-lived ones.
import { unique } from "../respond.ts";
import type { MetaError } from "../graph/graph-api.ts";
import type { AuthBody, MetaApp } from "../request/auth-call.ts";

type TokenPayload = { access_token?: string; error?: MetaError };

/** The OAuth endpoint URL with the app's credentials. */
function tokenUrl(app: MetaApp): URL {
  const url = new URL(
    `https://graph.facebook.com/${app.graphVersion}/oauth/access_token`,
  );
  url.searchParams.set("client_id", app.appId);
  url.searchParams.set("client_secret", app.appSecret);
  return url;
}

/** A long-lived token for `token`, or null when Meta does not give one. */
export async function extendToken(
  app: MetaApp,
  token: string,
): Promise<string | null> {
  // Parameter order as Meta's docs give it: grant_type first.
  const url = new URL(
    `https://graph.facebook.com/${app.graphVersion}/oauth/access_token`,
  );
  url.searchParams.set("grant_type", "fb_exchange_token");
  url.searchParams.set("client_id", app.appId);
  url.searchParams.set("client_secret", app.appSecret);
  url.searchParams.set("fb_exchange_token", token);
  const response = await fetch(url);
  const payload: TokenPayload = await response.json().catch(() => ({}));
  return response.ok && payload?.access_token
    ? String(payload.access_token)
    : null;
}

/**
 * Exchanges an authorization code. Facebook Login for Business codes exchange
 * with no redirect_uri at all. Codes minted by the plain JS SDK dialog need
 * one, and Meta accepts an explicitly empty value for those. Walk every shape
 * before giving up: null omits the parameter, "" sends it empty.
 */
export async function exchangeCode(
  app: MetaApp,
  code: string,
  body: AuthBody,
): Promise<{ token: string } | { lastError: MetaError | null }> {
  let lastError: MetaError | null = null;
  for (const redirectUri of redirectCandidates(body)) {
    const url = tokenUrl(app);
    url.searchParams.set("code", code);
    if (redirectUri !== null) {
      url.searchParams.set("redirect_uri", redirectUri);
    }
    const response = await fetch(url);
    const payload: TokenPayload = await response.json().catch(() => ({}));
    if (response.ok && payload?.access_token) {
      return { token: String(payload.access_token) };
    }
    lastError = payload?.error ?? lastError;
    // A code is single use. Once Meta says it was already redeemed there is
    // nothing left to retry, and further attempts only mask the real error.
    if (String(payload?.error?.message ?? "").includes("has been used")) {
      break;
    }
  }
  return { lastError };
}

/** No redirect_uri, an empty one, then each one the browser supplied. */
function redirectCandidates(body: AuthBody): Array<string | null> {
  const supplied = [
    ...(Array.isArray(body.redirect_uris)
      ? body.redirect_uris.filter(
          (value): value is string => typeof value === "string",
        )
      : []),
    ...(typeof body.redirect_uri === "string" ? [body.redirect_uri] : []),
  ].filter(Boolean);
  return [null, "", ...unique(supplied)];
}
