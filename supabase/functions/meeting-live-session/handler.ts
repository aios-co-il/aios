// The live meeting page's backend: it asks for a Realtime key, reads whether the bot is muted,
// and reports "be quiet" / "speak again" said in the meeting. Only the page made for a session
// (the secret in its URL) may call it; the bot gets no tools and no user's identity here.
import { serviceClient } from "../_shared/supabase-clients.ts";
import { loadCarmenAgent } from "../_shared/carmen/carmen-agent-row.ts";
import { loadMeetingBotAssistantName } from "../_shared/meeting-bot/load-assistant.ts";
import { loadMeetingOrg } from "../meeting-voice-webhook/org.ts";
import { authorizeLive } from "./auth.ts";
import { mintLiveKey } from "./mint.ts";
import { REALTIME } from "../carmen-realtime-session/realtime-config.ts";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type",
};
const MAX_KEYS = Number(Deno.env.get("MEETING_VOICE_MAX_KEYS")) || 20;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });
}

export async function handleMeetingLive(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: CORS });
  }
  if (req.method !== "POST") {
    return json({ error: "Method not allowed" }, 405);
  }
  const body = await req.json().catch(() => ({}));
  const db = serviceClient();
  const session = await authorizeLive(db, body.session_id, body.token);
  if (!session) {
    return json({ error: "Forbidden" }, 403);
  }
  if (body.action === "state") {
    return json({ muted: session.voice_muted });
  }
  if (body.action === "picture") {
    const { data, error } = await db
      .from("meeting_bot_sessions")
      .select("voice_live_picture_b64")
      .eq("id", session.id)
      .eq("tenant_id", session.tenant_id)
      .maybeSingle();
    if (error) {
      return json({ error: "picture_unavailable" }, 500);
    }
    return json({ picture_b64: data?.voice_live_picture_b64 ?? null });
  }
  if (body.action === "set_muted" && typeof body.muted === "boolean") {
    await db
      .from("meeting_bot_sessions")
      .update({ voice_muted: body.muted })
      .eq("id", session.id);
    return json({ muted: body.muted });
  }
  if (body.action !== "start") {
    return json({ error: "Unknown action" }, 400);
  }
  // Each key costs a session: count them so a looping page cannot run up the bill.
  if (session.voice_reply_count >= MAX_KEYS) {
    return json({ error: "Limit reached" }, 429);
  }
  const claim = await db
    .from("meeting_bot_sessions")
    .update({ voice_reply_count: session.voice_reply_count + 1 })
    .eq("id", session.id)
    .eq("voice_reply_count", session.voice_reply_count);
  if (claim.error) {
    return json({ error: "Try again" }, 409);
  }
  const [org, assistantName, agent] = await Promise.all([
    loadMeetingOrg(db, session.tenant_id),
    loadMeetingBotAssistantName(db, session.tenant_id),
    loadCarmenAgent(db, session.tenant_id, { activeOnly: false }).catch(
      () => null,
    ),
  ]);
  if (!org) {
    return json({ error: "Org unavailable" }, 503);
  }
  const secret = await mintLiveKey({
    db,
    tenantId: session.tenant_id,
    org,
    assistantName,
    agentVoice: agent?.voice ?? null,
  });
  if (!secret) {
    return json({ error: "No key" }, 502);
  }
  return json({
    client_secret: secret,
    model: REALTIME.model,
    assistant_name: assistantName,
    muted: session.voice_muted,
  });
}
