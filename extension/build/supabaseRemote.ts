import type { EnvironmentName } from "./environment";

/**
 * The remote in supabase/config.toml that each environment runs on. It sits apart from
 * environment.ts so tests run by the site's vitest can read it without the extension's
 * own dependencies (smol-toml).
 */
export const SUPABASE_REMOTE: Record<EnvironmentName, string> = {
  production: "production",
  staging: "develop",
};
