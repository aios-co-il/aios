/**
 * client-weekly-update-drafts — every Sunday morning (cron), a weekly update
 * draft per opted-in client (clients.weekly_update_enabled) goes to the
 * approval queue. Service role only; it never sends: an approved row is sent
 * by carmen-approval-execute.
 *
 * Body (all optional): tenant_id, client_id, dry_run (compose only).
 */
import {
  isGatewayServiceRoleRequest,
  projectServiceRoleKeys,
} from "../_shared/auth/edge-caller-auth.ts";
import { serviceClient } from "../_shared/supabase-clients.ts";
import { asUuidOrNull } from "../_shared/uuid.ts";
import { runWeeklyDrafts } from "./run.ts";

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method !== "POST") {
    return json({ error: "method not allowed" }, 405);
  }
  if (
    !isGatewayServiceRoleRequest(
      req.headers.get("Authorization"),
      projectServiceRoleKeys((name) => Deno.env.get(name)),
    )
  ) {
    return json({ error: "unauthorized" }, 401);
  }
  const body = await req.json().catch(() => ({}));
  const input = body && typeof body === "object" ? body : {};
  try {
    const outcomes = await runWeeklyDrafts(serviceClient(), {
      now: new Date(),
      tenantId: asUuidOrNull(input.tenant_id),
      clientId: asUuidOrNull(input.client_id),
      dryRun: input.dry_run === true,
    });
    console.log(
      "[client-weekly-update-drafts]",
      JSON.stringify(outcomes.map((o) => [o.client_id, o.status, o.reason])),
    );
    return json({ outcomes });
  } catch (error) {
    console.error("[client-weekly-update-drafts] failed", error);
    return json({ error: "weekly drafts failed" }, 500);
  }
});
