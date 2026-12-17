import { timingSafeEqualStr } from "./timing-safe-equal.ts";

export const MCP_UNAUTHORIZED_JSON_RPC_MESSAGE =
  "Unauthorized: invalid or missing bearer token";

/**
 * Bearer gate for internal MCP edge functions. Fails closed when every named
 * env secret is missing or empty; compares the presented token in constant time.
 */
export function isAuthorizedMcpBearer(
  bearer: string | undefined,
  envKeys: Array<string>,
  logTag: string,
): boolean {
  const secrets = envKeys
    .map((key) => (Deno.env.get(key) || "").trim())
    .filter(Boolean);
  if (!secrets.length) {
    console.error(
      `[${logTag}] MCP bearer not configured; rejecting request (expected one of: ${envKeys.join(", ")})`,
    );
    return false;
  }
  if (!bearer) {
    return false;
  }
  return secrets.some((secret) => timingSafeEqualStr(bearer, secret));
}
