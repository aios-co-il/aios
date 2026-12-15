import {
  isGatewayServiceRoleRequest,
  projectServiceRoleKeys,
} from "../_shared/auth/edge-caller-auth.ts";

/**
 * Only the service role may work the queue: it claims every tenant's jobs and
 * runs them with the service key, so no signed-in user may start a pass. The
 * JWT gateway (verify_jwt = true) lets the public anon key through, so the
 * role is checked here.
 */
export function queueCallerAllowed(
  req: Request,
  env: (name: string) => string | undefined = (name) => Deno.env.get(name),
): boolean {
  return isGatewayServiceRoleRequest(
    req.headers.get("Authorization"),
    projectServiceRoleKeys(env),
  );
}
