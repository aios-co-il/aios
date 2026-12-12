import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { accountAction } from "./actions/account.ts";
import { connectAction } from "./actions/connect.ts";
import { disconnectAction } from "./actions/disconnect.ts";
import { statusAction } from "./actions/status.ts";
import { callerTenantId, callerUser } from "./caller.ts";
import { corsHeaders } from "./cors.ts";
import { json } from "./responses.ts";

/**
 * The DataForSEO connection (old SerpApi as fallback) of the caller's
 * tenant. `?action=` is status, connect (body: email, password), disconnect
 * or account.
 */
export async function handleRequest(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const user = await callerUser(req, supabaseUrl);
    if (user instanceof Response) {
      return user;
    }
    const tenantId = await callerTenantId(supabase, user.id);
    if (!tenantId) {
      return json({ error: "No tenant found" }, 400);
    }

    const action = new URL(req.url).searchParams.get("action");
    if (action === "status") {
      return await statusAction(supabase, tenantId);
    }
    if (action === "connect") {
      return await connectAction(req, supabase, tenantId, user.id);
    }
    if (action === "disconnect") {
      return await disconnectAction(supabase, tenantId);
    }
    if (action === "account") {
      return await accountAction(supabase, tenantId);
    }
    return json({ error: "Invalid action" }, 400);
  } catch (error) {
    console.error("DataForSEO auth error:", error);
    return json({ error: String(error) }, 500);
  }
}
