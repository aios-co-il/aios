import {
  isGatewayServiceRoleRequest,
  projectServiceRoleKeys,
} from "../_shared/auth/edge-caller-auth.ts";

/**
 * Only the service role may ask for an analysis: its one caller is
 * run-ai-agent, which checks the tenant, client and campaign first. Relies on
 * verify_jwt = true, like isGatewayServiceRoleRequest.
 */
export function analyzeCallerAllowed(
  req: Request,
  env: (name: string) => string | undefined = (name) => Deno.env.get(name),
): boolean {
  return isGatewayServiceRoleRequest(
    req.headers.get("Authorization"),
    projectServiceRoleKeys(env),
  );
}
