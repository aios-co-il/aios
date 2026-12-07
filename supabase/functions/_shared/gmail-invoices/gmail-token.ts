import { gmailGoogleClient } from "../google-oauth/google-client.ts";
import type { DbClient } from "../supabase-clients.ts";

/** The gmail_tokens columns a refresh reads. */
export type GmailTokenRow = {
  user_id: string;
  access_token: string;
  refresh_token: string;
  expires_at: string;
};

/** Writes a refreshed access token back to the user's gmail_tokens row. */
export type SaveAccessToken = (
  userId: string,
  accessToken: string,
  expiresAt: string,
) => Promise<void>;

const REFRESH_MARGIN_MS = 60_000;

/**
 * An access token valid for at least another minute: the stored one, or a new
 * one from Google's token endpoint, which is then saved.
 */
export async function gmailAccessToken(
  token: GmailTokenRow,
  saveAccessToken: SaveAccessToken,
): Promise<string> {
  if (new Date(token.expires_at).getTime() > Date.now() + REFRESH_MARGIN_MS) {
    return token.access_token;
  }

  const { clientId, clientSecret } = gmailGoogleClient();
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: token.refresh_token,
      grant_type: "refresh_token",
    }),
  });
  const tokens = await response.json();
  if (!tokens.access_token) {
    throw new Error("Token refresh failed");
  }

  const expiresAt = new Date(Date.now() + tokens.expires_in * 1000);
  await saveAccessToken(
    token.user_id,
    tokens.access_token,
    expiresAt.toISOString(),
  );

  return tokens.access_token;
}

/** Saves refreshed tokens on the user's gmail_tokens row with the service role; a failed write is logged and the token still used. */
export function gmailTokenSaver(db: DbClient): SaveAccessToken {
  return async (userId, accessToken, expiresAt) => {
    const { error } = await db
      .from("gmail_tokens")
      .update({
        access_token: accessToken,
        expires_at: expiresAt,
        updated_at: new Date().toISOString(),
      })
      .eq("user_id", userId);
    if (error) {
      console.error("gmail_tokens refresh write failed:", error.message);
    }
  };
}
