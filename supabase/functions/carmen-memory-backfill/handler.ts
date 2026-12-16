import { serviceClient } from "../_shared/supabase-clients.ts";
import { requireAuth } from "../_shared/security.ts";
import { errorMessage } from "../_shared/error-message.ts";

export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

type BackfillAuth = {
  authenticate: typeof requireAuth;
  isAdmin: (userId: string) => Promise<boolean>;
};

/** Gate tenant-wide maintenance before any tenant lookup or seeder can run. */
export function createBackfillHandler(
  run: (request: Request) => Promise<Response>,
  auth: BackfillAuth = { authenticate: requireAuth, isAdmin: isBackfillAdmin },
) {
  return async (request: Request): Promise<Response> => {
    if (request.method === "OPTIONS") {
      return new Response("ok", { headers: corsHeaders });
    }

    try {
      const caller = await auth.authenticate(request);
      if (!caller) {
        return refusal(401);
      }
      if (
        caller.kind !== "service" &&
        (!caller.userId || !(await auth.isAdmin(caller.userId)))
      ) {
        return refusal(403);
      }

      return await run(request);
    } catch (error) {
      console.error("[memory-backfill] request failed", errorMessage(error));
      return new Response(JSON.stringify({ error: "Backfill failed" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
  };
}

/** Only verified super admins and internal service callers run tenant-wide backfills. */
async function isBackfillAdmin(userId: string): Promise<boolean> {
  const { data, error } = await serviceClient().rpc("is_super_admin", {
    _user_id: userId,
  });
  if (error) {
    throw error;
  }

  return data === true;
}

/** Return a generic refusal without exposing any tenant data. */
function refusal(status: 401 | 403) {
  console.warn("[memory-backfill] unauthorized maintenance request", {
    status,
  });
  return new Response(
    JSON.stringify({ error: status === 401 ? "Unauthorized" : "Forbidden" }),
    {
      status,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    },
  );
}
