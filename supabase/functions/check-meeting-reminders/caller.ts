import {
  isGatewayServiceRoleRequest,
  projectServiceRoleKeys,
} from "../_shared/auth/edge-caller-auth.ts";

/**
 * Only the service role may run the reminders: a run messages every tenant's
 * leads and answers with their ids and company names. The JWT gateway
 * (verify_jwt = true) lets the public anon key through, so the role is
 * checked here. A cron job for it must send Vault's service key.
 */
export function remindersCallerAllowed(
  req: Request,
  env: (name: string) => string | undefined = (name) => Deno.env.get(name),
): boolean {
  return isGatewayServiceRoleRequest(
    req.headers.get("Authorization"),
    projectServiceRoleKeys(env),
  );
}
