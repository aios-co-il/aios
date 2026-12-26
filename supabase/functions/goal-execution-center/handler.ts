import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { requireAuth } from "../_shared/security.ts";
import { dispatchGoalExecutionAction } from "./dispatch.ts";
import { cors, json } from "./respond.ts";

/** Handles one goal-execution-center HTTP request. */
export async function handleGoalExecutionCenter(
  req: Request,
): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: cors });
  }

  try {
    const auth = await requireAuth(req);
    if (!auth) {
      return json({ error: "Unauthorized" }, 401);
    }

    const body = await req.json().catch(() => ({}));
    const action = String(body.action || "");
    const tenantId = String(body.tenant_id || "").trim();
    if (!tenantId) {
      return json({ error: "tenant_id required" }, 400);
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );
    const userId = auth.kind === "user" ? auth.userId : null;

    return await dispatchGoalExecutionAction(action, {
      supabase,
      tenantId,
      userId,
      body,
    });
  } catch (e: unknown) {
    console.error("[goal-execution-center]", e);
    return json({ error: e instanceof Error ? e.message : String(e) }, 500);
  }
}
