// Tokens Supabase Auth issues to an OAuth client (a user's own Claude, through AIOS's OAuth 2.1
// server) carry client_id. They are meant for claude-byo-mcp only, so a function that identifies
// its caller with auth.getUser() refuses them: Auth would otherwise report the user, and a
// function working with the service role would act for that user.

function payloadOf(token: string): Record<string, unknown> | null {
  const part = token.split(".")[1];
  if (!part) {
    return null;
  }
  try {
    const json = atob(part.replace(/-/g, "+").replace(/_/g, "/"));
    const payload: unknown = JSON.parse(json);
    return payload && typeof payload === "object"
      ? (payload as Record<string, unknown>)
      : null;
  } catch {
    // Not a JWT payload; Auth refuses such a token anyway.
    return null;
  }
}

/** True when the token was issued to an OAuth client (has a non-empty client_id). */
export function isOAuthClientToken(token: string | null | undefined): boolean {
  const clientId = token ? payloadOf(token.trim())?.client_id : null;
  return typeof clientId === "string" && clientId !== "";
}

/** isOAuthClientToken for an Authorization header value ("Bearer <token>"). */
export function isOAuthClientBearer(
  authHeader: string | null | undefined,
): boolean {
  const match = /^bearer\s+(.+)$/i.exec(authHeader?.trim() ?? "");
  return isOAuthClientToken(match?.[1]);
}
