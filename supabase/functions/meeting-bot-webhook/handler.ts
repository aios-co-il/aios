// Recall.ai webhook: bot lifecycle + post-meeting ingest into zoom_recordings pipeline.
// Redeploy trigger: rebundle _shared/meeting-bot-finalize.ts (summary_scope + calendar fields).
import { serviceClient } from "../_shared/supabase-clients.ts";
import {
  mapRecallEventToStatus,
  verifyRecallWebhook,
} from "../_shared/recall.ts";
import { corsHeaders, json } from "./http.ts";
import { ingestSession } from "./ingest.ts";
import { applyStatusEvent } from "./status-event.ts";

/** The parts of a Recall delivery the webhook acts on. */
interface RecallDelivery {
  event: string;
  botId: string;
  subCode: string | null;
}

/** Reads the event, bot id and sub code from a parsed Recall payload. */
function readDelivery(payload: Record<string, unknown>): RecallDelivery {
  const data = (payload.data as Record<string, unknown>) || {};
  const inner = (data.data as Record<string, unknown>) || {};
  const bot = (data.bot as Record<string, unknown>) || {};
  return {
    event: String(payload.event || ""),
    botId: String(bot.id || ""),
    subCode: inner.sub_code ? String(inner.sub_code) : null,
  };
}

/** The function's request handler: signed Recall deliveries only. */
export async function handleRecallWebhook(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return json({ error: "Method not allowed" }, 405);
  }

  const rawBody = await req.text();

  const verified = await verifyRecallWebhook(rawBody, req.headers);
  if (!verified) {
    console.error("[meeting-bot-webhook] invalid signature");
    return json({ error: "Invalid signature" }, 403);
  }

  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return json({ error: "Invalid JSON" }, 400);
  }

  const { event, botId, subCode } = readDelivery(payload);

  const admin = serviceClient();

  if (!botId) {
    return json({ received: true });
  }

  const { data: session } = await admin
    .from("meeting_bot_sessions")
    .select("*")
    .eq("external_bot_id", botId)
    .maybeSingle();

  if (!session) {
    console.warn("[meeting-bot-webhook] no session for bot", botId);
    return json({ received: true });
  }

  // `bot.done` only means the bot left — with a streaming transcript the artifact
  // is often still processing, so `transcript.done` is the other trigger to ingest.
  const isIngestEvent =
    event === "bot.done" ||
    event === "transcript.done" ||
    event === "recording.done";

  const newStatus = mapRecallEventToStatus(event);
  if (newStatus && !isIngestEvent) {
    await applyStatusEvent(admin, session, { event, subCode, newStatus });
    return json({ received: true });
  }

  if (!isIngestEvent) {
    return json({ received: true });
  }
  return json(await ingestSession(admin, session, event));
}
