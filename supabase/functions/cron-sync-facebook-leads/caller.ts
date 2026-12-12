import {
  isGatewayServiceRoleRequest,
  projectServiceRoleKeys,
} from "../_shared/auth/edge-caller-auth.ts";

/**
 * Only the service role (the pg_cron job, sending Vault's service key) may run
 * the sync: a run imports every tenant's Facebook leads and fires their
 * lead_created automations. The JWT gateway (verify_jwt = true) lets the
 * public anon key through, so the role is checked here.
 */
export function syncCallerAllowed(
  req: Request,
  env: (name: string) => string | undefined = (name) => Deno.env.get(name),
): boolean {
  return isGatewayServiceRoleRequest(
    req.headers.get("Authorization"),
    projectServiceRoleKeys(env),
  );
}
