import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { createTask } from "./create-task.ts";
import { corsHeaders, json } from "./respond.ts";
import type { TaskPayload } from "./task-payload.ts";
import { updateTask } from "./update-task.ts";
import { refuseWithoutSecret } from "./webhook-secret.ts";

Deno.serve(async (req) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const refused = refuseWithoutSecret(req);
  if (refused) {
    return refused;
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const payload: TaskPayload = await req.json();
    const action = payload.action || "create";

    if (action === "update") {
      return await updateTask(supabase, payload);
    }
    return await createTask(supabase, payload);
  } catch (error) {
    console.error("💥 Webhook error:", error);
    return json({ success: false, error: "Internal server error" }, 500);
  }
});
