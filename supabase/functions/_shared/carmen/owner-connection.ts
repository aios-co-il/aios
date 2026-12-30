/** The user carmen-tools-mcp acts as unless CARMEN_MCP_USER_ID says otherwise: David. */
export const OWNER_USER_ID = "ac7b2493-dcfa-47d8-80cc-b3900a406c46";

type EnvReader = (name: string) => string | undefined;

/** The one organization carmen-tools-mcp's key is bound to; empty when not configured. */
export function ownerConnectionTenant(
  env: EnvReader = (name) => Deno.env.get(name),
): string {
  return env("CARMEN_MCP_TENANT_ID") || env("CLAUDE_DEFAULT_TENANT_ID") || "";
}

/**
 * Whether a call is David's own, in the organization his connection is bound to.
 * The user is compared with a fixed id, so pointing CARMEN_MCP_USER_ID at someone
 * else does not pass, and no configured organization means no.
 */
export function isOwnerConnection(
  call: { tenantId: string; userId: string },
  env?: EnvReader,
): boolean {
  const tenant = ownerConnectionTenant(env);
  return (
    tenant !== "" && call.tenantId === tenant && call.userId === OWNER_USER_ID
  );
}
