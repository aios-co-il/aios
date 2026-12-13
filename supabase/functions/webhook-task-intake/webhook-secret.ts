import { timingSafeEqualStr } from "../_shared/timing-safe-equal.ts";
import { json } from "./respond.ts";

/**
 * Require the shared secret (x-webhook-secret header or ?secret=). Returns the
 * refusal to send, or null when the caller may go on.
 */
export function refuseWithoutSecret(req: Request): Response | null {
  const expectedSecret = Deno.env.get("WEBHOOK_TASK_INTAKE_SECRET");
  if (!expectedSecret) {
    return json({ error: "Server misconfigured: missing webhook secret" }, 500);
  }
  const providedSecret =
    req.headers.get("x-webhook-secret") ??
    new URL(req.url).searchParams.get("secret");
  if (!providedSecret || !timingSafeEqualStr(providedSecret, expectedSecret)) {
    return json({ error: "Unauthorized" }, 401);
  }
  return null;
}
