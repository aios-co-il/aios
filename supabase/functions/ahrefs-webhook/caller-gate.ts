/**
 * Who may call ahrefs-webhook: only the service role (fetch-ahrefs-snapshot
 * posts its reports with the service key). The function writes with the
 * service role and trusts tenant_id/client_id from the body, so a user JWT or
 * the public anon key must never reach it.
 */
import {
  isGatewayServiceRoleRequest,
  projectServiceRoleKeys,
} from "../_shared/auth/edge-caller-auth.ts";
import { corsHeaders } from "./cors.ts";

/** True when the bearer is one of the project's service keys or a service_role JWT. */
export function isServiceCaller(req: Request): boolean {
  return isGatewayServiceRoleRequest(
    req.headers.get("authorization"),
    projectServiceRoleKeys((name) => Deno.env.get(name)),
  );
}

/** The 401 answered to any other caller, with no detail. */
export function unauthorizedResponse(): Response {
  return new Response(JSON.stringify({ error: "Unauthorized" }), {
    status: 401,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
