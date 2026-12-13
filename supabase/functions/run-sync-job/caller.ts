import {
  isGatewayServiceRoleRequest,
  projectServiceRoleKeys,
} from "../_shared/auth/edge-caller-auth.ts";

/**
 * Only the service role may run a batch: start-sync-job starts the first run
 * and each run starts the next, both with the service key. A run syncs a
 * tenant's leads to ManyChat, so no other caller may start or resume one. The
 * JWT gateway (verify_jwt = true) lets the public anon key through, so the
 * role is checked here.
 */
export function runCallerAllowed(
  req: Request,
  env: (name: string) => string | undefined = (name) => Deno.env.get(name),
): boolean {
  return isGatewayServiceRoleRequest(
    req.headers.get("Authorization"),
    projectServiceRoleKeys(env),
  );
}
