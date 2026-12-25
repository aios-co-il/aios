/** The address each AIOS environment opens in the desktop window. */
export const APP_URLS = {
  production: "https://aios.co.il",
  staging: "https://staging.aios.co.il",
} as const;

export type DesktopEnv = keyof typeof APP_URLS;

/** Reads the environment from AIOS_DESKTOP_ENV; anything but "staging" is Production. */
export function resolveEnv(value: string | undefined): DesktopEnv {
  return value === "staging" ? "staging" : "production";
}

/** The origins the window may stay on: the app, the Supabase API it signs in through and the sign-in pages of Google and Microsoft. */
export function allowedOrigins(env: DesktopEnv): Set<string> {
  const origins = new Set<string>([new URL(APP_URLS[env]).origin]);
  origins.add("https://api.aios.co.il");
  origins.add("https://api-staging.aios.co.il");
  // Social sign-in happens inside the window so the session returns to the app.
  origins.add("https://accounts.google.com");
  origins.add("https://login.microsoftonline.com");
  origins.add("https://login.live.com");
  return origins;
}

/** True when the window may navigate to this address; other links open in the user's browser. */
export function isAllowedNavigation(url: string, env: DesktopEnv): boolean {
  try {
    return allowedOrigins(env).has(new URL(url).origin);
  } catch {
    return false;
  }
}

/** True only for the app's own origin: the one that may use the microphone and notifications. */
export function isAppOrigin(url: string, env: DesktopEnv): boolean {
  try {
    return new URL(url).origin === new URL(APP_URLS[env]).origin;
  } catch {
    return false;
  }
}
