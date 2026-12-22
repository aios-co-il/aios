// The site's home page sends a visitor whose storage holds any `sb-…-auth-token` session to
// /auth. A session saved under an earlier Supabase address is never read or cleared by
// supabase-js, so after sign-out it kept sending the visitor to the sign-in page.

const AUTH_SESSION_KEY = /^sb-.+-auth-token$/;

/** The key supabase-js saves the session of `supabaseUrl` under. */
export function authSessionKey(supabaseUrl: string): string {
  return `sb-${new URL(supabaseUrl).hostname.split(".")[0]}-auth-token`;
}

/** Removes every saved Supabase session except `keepKey` from `storage`. */
export function clearAuthSessions(keepKey?: string, storage?: Storage): void {
  try {
    const target = storage ?? window.localStorage;
    const staleKeys = Object.keys(target).filter(
      (key) => AUTH_SESSION_KEY.test(key) && key !== keepKey,
    );

    for (const key of staleKeys) {
      target.removeItem(key);
    }
  } catch (error) {
    // Blocked storage must not stop the app from loading or the sign-out from finishing.
    console.warn("Could not clear saved auth sessions", error);
  }
}
