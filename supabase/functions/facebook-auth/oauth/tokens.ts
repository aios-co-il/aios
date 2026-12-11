import { type FbCredentials, GRAPH } from "../context.ts";

/** Facebook's answer to a token request. */
export type TokenAnswer = {
  access_token?: string;
  expires_in?: number;
  error?: { message?: string };
};

/** Exchanges the login code for a short-lived user token. */
export async function exchangeCode(
  credentials: FbCredentials,
  redirectUri: string,
  code: string,
): Promise<{ ok: boolean; data: TokenAnswer }> {
  const tokenUrl = new URL(`${GRAPH}/oauth/access_token`);
  tokenUrl.searchParams.set("client_id", credentials.appId);
  tokenUrl.searchParams.set("redirect_uri", redirectUri);
  tokenUrl.searchParams.set("client_secret", credentials.appSecret);
  tokenUrl.searchParams.set("code", code);

  const tokenResponse = await fetch(tokenUrl.toString());
  return { ok: tokenResponse.ok, data: await tokenResponse.json() };
}

/** The long-lived token and its lifetime, falling back to the short-lived one. */
export async function longLivedToken(
  credentials: FbCredentials,
  short: TokenAnswer,
): Promise<{
  finalToken: string | undefined;
  finalExpiry: number | undefined;
}> {
  const longLivedUrl = new URL(`${GRAPH}/oauth/access_token`);
  longLivedUrl.searchParams.set("grant_type", "fb_exchange_token");
  longLivedUrl.searchParams.set("client_id", credentials.appId);
  longLivedUrl.searchParams.set("client_secret", credentials.appSecret);
  longLivedUrl.searchParams.set(
    "fb_exchange_token",
    String(short.access_token),
  );

  const longLivedResponse = await fetch(longLivedUrl.toString());
  const longLivedData: TokenAnswer = await longLivedResponse.json();
  return {
    finalToken: longLivedData.access_token || short.access_token,
    finalExpiry: longLivedData.expires_in || short.expires_in,
  };
}

/** When the token expires: its lifetime from now, 60 days when Facebook gave none. */
export function tokenExpiresAt(finalExpiry: number | undefined): string {
  return new Date(Date.now() + (finalExpiry || 5184000) * 1000).toISOString();
}

/** The token to save; a connection without one cannot work, so this throws (a 500). */
export function requireToken(finalToken: string | undefined): string {
  if (!finalToken) {
    throw new Error("Facebook returned no access token");
  }
  return finalToken;
}
