/** Stable Supabase functions host for characterization HTML and logs. */
const STABLE_FUNCTIONS_ORIGIN = "https://example.com";

/**
 * Replace project-specific Supabase origins before snapshot/digest compares.
 * CI and local vitest often use different `VITE_SUPABASE_URL` values.
 */
export function scrubSupabaseFunctionHosts(text: string): string {
  return text.replace(
    /https?:\/\/[^/"\s]+(?=\/functions\/v1\/)/g,
    STABLE_FUNCTIONS_ORIGIN,
  );
}
