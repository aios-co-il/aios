// Mute or unmute the agent in a live meeting from the app's button. A signed-in
// member of the session's tenant only; the same flag "<name> תשתקי" sets.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { refuseUnlessTenantMember } from "../_shared/auth/tenant-member-gate.ts";
import { serviceClient } from "../_shared/supabase-clients.ts";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });
}

/** The signed-in user's id, or null. */
async function signedInUser(req: Request): Promise<string | null> {
  const authorization = req.headers.get("Authorization");
  if (!authorization) {
    return null;
  }
  const client = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!,
    { global: { headers: { Authorization: authorization } } },
  );
  const { data } = await client.auth.getUser();
  return data.user?.id ?? null;
}

/** Sets voice_muted on a voice session of the caller's tenant. */
export async function handleVoiceControl(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: CORS });
  }
  const userId = await signedInUser(req);
  if (!userId) {
    return json({ error: "Unauthorized" }, 401);
  }
  const body = await req.json().catch(() => ({}));
  if (typeof body.session_id !== "string" || typeof body.muted !== "boolean") {
    return json({ error: "session_id and muted are required" }, 400);
  }
  const db = serviceClient();
  const { data: session } = await db
    .from("meeting_bot_sessions")
    .select("id, tenant_id, voice_mode")
    .eq("id", body.session_id)
    .maybeSingle();
  if (!session || session.voice_mode === "off") {
    return json({ error: "Not found" }, 404);
  }
  const refused = await refuseUnlessTenantMember(
    db,
    session.tenant_id,
    userId,
    CORS,
  );
  if (refused) {
    return refused;
  }
  const { error } = await db
    .from("meeting_bot_sessions")
    .update({ voice_muted: body.muted })
    .eq("id", session.id)
    .eq("tenant_id", session.tenant_id);
  if (error) {
    return json({ error: "Update failed" }, 500);
  }
  return json({ ok: true, muted: body.muted });
}
