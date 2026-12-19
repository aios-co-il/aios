/**
 * The refusals manage-manus-wa returns before a request reaches the Manus
 * gateway. Each check answers null when the request may go on.
 */

import { bearerToken } from "../_shared/automation-run-auth.ts";
import { checkWhatsAppSend } from "../_shared/integration-guard.ts";
import {
  authorizeManusSend,
  isAnonToken,
  type ManusSendAuthInput,
} from "./send-auth.ts";
import type { LineGatewayContext } from "../_shared/wa-gateway/line-gateway-url.ts";
import {
  authorizeLineAdmin,
  type LineAdminAuthInput,
} from "./line-admin-auth.ts";
import { resolveLineRoute } from "./line-gateway.ts";

/** The line's gateway route, or a 400 when settings.gateway_url is disallowed. */
export function lineRouteOrRefusal(
  settings: unknown,
  manusBase: string,
  headers: Record<string, string>,
  context?: LineGatewayContext,
): Response | { base: string; own: boolean } {
  const routed = resolveLineRoute(settings, manusBase, context);
  if (!routed.ok) {
    return json(routed.body, 400, headers);
  }
  return routed.route;
}

/** 401 for the public anon key, which no action accepts. */
export function anonRefusal(
  authHeader: string,
  serviceRoleKey: string,
  headers: Record<string, string>,
): Response | null {
  return isAnonToken(bearerToken(authHeader), serviceRoleKey)
    ? json({ error: "Unauthorized" }, 401, headers)
    : null;
}

/** 500 for a failed integration lookup: logged, and never read as "not found". */
export function integrationLookupFailure(
  integrationId: string,
  error: { message: string },
  headers: Record<string, string>,
): Response {
  console.error(
    "[manage-manus-wa] integration lookup failed",
    integrationId,
    error.message,
  );
  return json({ error: "Internal error" }, 500, headers);
}

/** 401/403/404 when this caller may not send from the integration (send-auth.ts). */
export async function manusSendRefusal(
  input: ManusSendAuthInput,
  headers: Record<string, string>,
): Promise<Response | null> {
  try {
    const auth = await authorizeManusSend(input);
    return auth.ok ? null : json({ error: auth.error }, auth.status, headers);
  } catch (err) {
    // A failed membership lookup must not reach the caller as Postgres text.
    console.error(
      "[manage-manus-wa] send_message auth lookup failed",
      err instanceof Error ? err.message : err,
    );
    return json({ error: "Internal error" }, 500, headers);
  }
}

/** 401/403 when this caller may not run `action` on the line or tenant (line-admin-auth.ts); 500 when a lookup fails. send_message is left to send-auth.ts. */
export async function lineAdminRefusal(
  action: string,
  input: LineAdminAuthInput,
  headers: Record<string, string>,
): Promise<Response | null> {
  if (action === "send_message") {
    return null;
  }
  try {
    const auth = await authorizeLineAdmin(input);
    return auth.ok ? null : json({ error: auth.error }, auth.status, headers);
  } catch (err) {
    console.error(
      "[manage-manus-wa] line admin auth lookup failed",
      err instanceof Error ? err.message : err,
    );
    return json({ error: "Internal error" }, 500, headers);
  }
}

/** 403 blocked_by_staging_safe_mode when the Staging outbound guard blocks this phone. */
export function stagingBlockResponse(
  phone: string,
  headers: Record<string, string>,
  check = checkWhatsAppSend,
): Response | null {
  const guard = check(phone);
  if (guard.decision !== "BLOCK") {
    return null;
  }
  console.warn("[manage-manus-wa] blocked by integration-guard", guard);
  return json(
    {
      error: "blocked_by_staging_safe_mode",
      reason: guard.reason,
      environment: guard.environment,
    },
    403,
    headers,
  );
}

/** A JSON response with the caller's CORS headers. */
function json(
  body: unknown,
  status: number,
  headers: Record<string, string>,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...headers, "Content-Type": "application/json" },
  });
}
