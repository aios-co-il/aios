import {
  isGatewayServiceRoleRequest,
  projectServiceRoleKeys,
} from "../_shared/auth/edge-caller-auth.ts";

export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

/**
 * Only the service role (the pg_cron job, sending Vault's service key) may run
 * the probe: a run writes health rows, calls paid provider canaries and can
 * send the WhatsApp health digest. The JWT gateway (verify_jwt = true) lets the
 * public anon key through, so the role is checked here.
 */
export function probeCallerAllowed(
  req: Request,
  env: (name: string) => string | undefined = (name) => Deno.env.get(name),
): boolean {
  return isGatewayServiceRoleRequest(
    req.headers.get("Authorization"),
    projectServiceRoleKeys(env),
  );
}

/** The CORS preflight answer, a 401 for any caller but the service role, or null to run the probe. */
export function probeEarlyResponse(req: Request): Response | null {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  if (!probeCallerAllowed(req)) {
    console.warn(
      "[carmen-health-probe] refused: caller is not the service role",
    );
    return new Response(JSON.stringify({ error: "unauthorized" }), {
      status: 401,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
  return null;
}
