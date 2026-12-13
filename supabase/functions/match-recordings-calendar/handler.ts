// Backfill/retry calendar matching for existing recordings.
// Defaults to dry_run=true; pass dry_run=false to apply the reported matches.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { isServiceRoleJwt, preferredCalendarUser } from "./caller.ts";
import { corsHeaders, json } from "../_shared/http/cors-json.ts";
import { runMatchPass } from "./match-pass.ts";

/** The from/to range (default: the last 30 days), or null when invalid. */
function matchRange(body: {
  from?: string;
  to?: string;
}): { from: Date; to: Date } | null {
  const now = new Date();
  const defaultFrom = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const from = new Date(body.from || defaultFrom.toISOString());
  const to = new Date(body.to || now.toISOString());
  if (
    !Number.isFinite(from.getTime()) ||
    !Number.isFinite(to.getTime()) ||
    from > to
  ) {
    return null;
  }
  return { from, to };
}

/** Matches one tenant's recordings to calendar events, as a member or the service role. */
export async function handleMatchRecordingsCalendar(
  req: Request,
): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return json({ error: "Method not allowed" }, 405);
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return json({ error: "Missing authorization" }, 401);
    }

    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const token = authHeader.replace(/^Bearer\s+/i, "");
    const isServiceCall = token === SERVICE_ROLE_KEY || isServiceRoleJwt(token);
    const body = await req.json().catch(() => ({}));
    const tenantId = typeof body.tenant_id === "string" ? body.tenant_id : null;
    if (!tenantId) {
      return json({ error: "tenant_id is required" }, 400);
    }

    const caller = await preferredCalendarUser({
      authHeader,
      isServiceCall,
      tenantId,
      bodyUserId: body.user_id,
      supabaseUrl: SUPABASE_URL,
    });
    if (caller instanceof Response) {
      return caller;
    }

    const range = matchRange(body);
    if (!range) {
      return json({ error: "Invalid from/to range" }, 400);
    }
    const dryRun = body.dry_run !== false;
    const limit = Math.min(200, Math.max(1, Number(body.limit) || 100));

    const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);
    const result = await runMatchPass(admin, {
      tenantId,
      ...range,
      dryRun,
      limit,
      preferredUserId: caller.userId,
    });
    if ("error" in result) {
      return json({ error: result.error }, 500);
    }
    return json(result.report);
  } catch (error) {
    console.error("[match-recordings-calendar] error", error);
    return json(
      { error: error instanceof Error ? error.message : "Unknown error" },
      500,
    );
  }
}
