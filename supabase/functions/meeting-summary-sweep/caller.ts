import {
  isGatewayServiceRoleRequest,
  projectServiceRoleKeys,
} from "../_shared/auth/edge-caller-auth.ts";

/**
 * Only the service role (the pg_cron job) may run the sweep. The cron sends
 * Vault's key, which need not equal SUPABASE_SERVICE_ROLE_KEY (aios#2227); the
 * JWT gateway (verify_jwt = true) has already verified it.
 */
export function sweepCallerAllowed(
  req: Request,
  env: (name: string) => string | undefined = (name) => Deno.env.get(name),
): boolean {
  return isGatewayServiceRoleRequest(
    req.headers.get("Authorization"),
    projectServiceRoleKeys(env),
  );
}
