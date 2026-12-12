import {
  isGatewayServiceRoleRequest,
  projectServiceRoleKeys,
} from "../_shared/auth/edge-caller-auth.ts";

/**
 * Only the service role (the pg_cron job and the next-batch kick, both
 * sending Vault's service key) may run the sync: a run pulls every tenant's Meta insights with their stored tokens, writes their report rows and chains the campaign pulse. The JWT gateway
 * (verify_jwt = true) lets the public anon key through, so the role is
 * checked here.
 */
export function cronCallerAllowed(
  req: Request,
  env: (name: string) => string | undefined = (name) => Deno.env.get(name),
): boolean {
  return isGatewayServiceRoleRequest(
    req.headers.get("Authorization"),
    projectServiceRoleKeys(env),
  );
}
