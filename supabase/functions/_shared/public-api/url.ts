// The project's API address as people and services outside it reach it.
//
// PUBLIC_API_URL is the project's custom domain (https://api.aios.co.il on
// Production); without it the address is SUPABASE_URL, which Supabase always
// sets to the project's own supabase.co address. Use it for every address
// handed to someone outside the project (webhook URLs, MCP URLs, feeds,
// agent callbacks). A call the function makes to its own project keeps using
// SUPABASE_URL: the Staging outbound guard allows only that origin.

/** Reads environment values; Deno.env in production, a fake in tests. */
export interface EnvReader {
  get(key: string): string | undefined;
}

/** The public API base URL without a trailing slash, or "" when neither variable is set. */
export function publicApiUrl(env: EnvReader = Deno.env): string {
  const base = env.get("PUBLIC_API_URL") || env.get("SUPABASE_URL") || "";

  return base.replace(/\/+$/, "");
}

/** The public URL of one of this project's edge functions (`fn` may carry a sub-path). */
export function publicFunctionUrl(
  fn: string,
  env: EnvReader = Deno.env,
): string {
  return `${publicApiUrl(env)}/functions/v1/${fn}`;
}

/**
 * The address on the public domain of a URL that points at this project's own SUPABASE_URL,
 * such as a signed storage link (the signature does not depend on the host). Any other URL,
 * or one when no public domain is set, is returned as it is.
 */
export function onPublicApi(url: string, env: EnvReader = Deno.env): string {
  const own = (env.get("SUPABASE_URL") || "").replace(/\/+$/, "");
  const pub = publicApiUrl(env);
  if (!own || !pub || own === pub || !url.startsWith(`${own}/`)) {
    return url;
  }
  return `${pub}${url.slice(own.length)}`;
}
