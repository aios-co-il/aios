import { timingSafeEqualStr } from "../_shared/timing-safe-equal.ts";
import { json } from "./respond.ts";

/**
 * Optional shared secret (WEBHOOK_LEAD_INTAKE_SECRET). When it is set, callers
 * must pass it in the x-webhook-secret header or the ?secret= query param, or
 * get 401. When it is unset the request is still accepted, so existing Wix /
 * Make / Zapier URLs keep working, and a warning is logged.
 */
export function refuseWrongSecret(req: Request): Response | null {
  const expectedSecret = Deno.env.get("WEBHOOK_LEAD_INTAKE_SECRET");
  if (!expectedSecret) {
    console.warn(
      "webhook-lead-intake: WEBHOOK_LEAD_INTAKE_SECRET is not set; accepting an unauthenticated request",
    );
    return null;
  }
  const providedSecret =
    req.headers.get("x-webhook-secret") ??
    new URL(req.url).searchParams.get("secret");
  if (!providedSecret || !timingSafeEqualStr(providedSecret, expectedSecret)) {
    return json({ error: "Unauthorized" }, 401);
  }
  return null;
}
