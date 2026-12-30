// Live voice for the meeting bot: Recall streams each finished utterance here; when
// someone addresses the bot, the org's Carmen answers and the bot says it in the meeting.
// Muting ("<name> תשתקי") keeps it silent until someone asks it to speak again.
import { serviceClient } from "../_shared/supabase-clients.ts";
import { recallApiKey, verifyRecallWebhook } from "../_shared/recall.ts";
import { loadMeetingBotAssistantName } from "../_shared/meeting-bot/load-assistant.ts";
import { loadCarmenAgent } from "../_shared/carmen/carmen-agent-row.ts";
import { answerInMeeting } from "./brain.ts";
import { sendRecallAudio } from "./play-audio.ts";
import { decideVoiceAction } from "./decide.ts";
import { speakMp3, toBase64 } from "./speak.ts";
import { orgSpeechKeys } from "../_shared/voice/speech-keys.ts";

const LOG = "[meeting-voice-webhook]";
const ok = () =>
  new Response(JSON.stringify({ received: true }), {
    headers: { "Content-Type": "application/json" },
  });

/** Max spoken replies per meeting: the cost cap (env MEETING_VOICE_MAX_REPLIES). */
function maxReplies(): number {
  const n = Number(Deno.env.get("MEETING_VOICE_MAX_REPLIES"));
  return Number.isFinite(n) && n > 0 ? n : 40;
}

/** The utterance's words, speaker and bot id from a transcript.data delivery. */
function readUtterance(payload: Record<string, any>) {
  const data = payload.data ?? {};
  const inner = data.data ?? {};
  const words: Array<{ text?: string }> = Array.isArray(inner.words)
    ? inner.words
    : [];
  return {
    event: String(payload.event ?? ""),
    botId: String(data.bot?.id ?? ""),
    text: words
      .map((w) => w.text ?? "")
      .join(" ")
      .trim(),
    speaker: String(inner.participant?.name ?? ""),
  };
}

export async function handleMeetingVoice(req: Request): Promise<Response> {
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }
  const raw = await req.text();
  // Speaking costs money: unlike the recording webhook, no secret means no deliveries.
  if (!(
    Deno.env.get("RECALL_WORKSPACE_VERIFICATION_SECRET") ||
    Deno.env.get("RECALL_SVIX_WEBHOOK_SECRET")
  )) {
    return new Response("Not configured", { status: 503 });
  }
  if (!(await verifyRecallWebhook(raw, req.headers))) {
    return new Response("Invalid signature", { status: 403 });
  }
  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(raw);
  } catch {
    return new Response("Invalid JSON", { status: 400 });
  }
  const { event, botId, text, speaker } = readUtterance(payload);
  if (event !== "transcript.data" || !botId || !text || !recallApiKey()) {
    return ok();
  }

  const db = serviceClient();
  const { data: session } = await db
    .from("meeting_bot_sessions")
    .select(
      "id, tenant_id, bot_name, voice_mode, voice_muted, voice_reply_count, voice_last_reply_at",
    )
    .eq("external_bot_id", botId)
    .maybeSingle();
  if (!session || session.voice_mode !== "turn") {
    return ok();
  }
  // The bot's own voice comes back as a transcript line; never answer it.
  if (speaker && session.bot_name && speaker === session.bot_name) {
    return ok();
  }

  const assistantName = await loadMeetingBotAssistantName(
    db,
    session.tenant_id,
  );
  const last = session.voice_last_reply_at
    ? Date.parse(session.voice_last_reply_at)
    : NaN;
  const action = decideVoiceAction(text, {
    muted: session.voice_muted,
    assistantName,
    replyCount: session.voice_reply_count,
    maxReplies: maxReplies(),
    secondsSinceReply: Number.isFinite(last)
      ? (Date.now() - last) / 1000
      : null,
  });

  if (action === "ignore") {
    return ok();
  }
  if (action === "mute" || action === "unmute") {
    await db
      .from("meeting_bot_sessions")
      .update({
        voice_muted: action === "mute",
      })
      .eq("id", session.id);
    return ok();
  }

  // Claim the turn first so two quick deliveries do not both answer.
  const { error: claimError } = await db
    .from("meeting_bot_sessions")
    .update({
      voice_reply_count: session.voice_reply_count + 1,
      voice_last_reply_at: new Date().toISOString(),
    })
    .eq("id", session.id)
    .eq("voice_reply_count", session.voice_reply_count);
  if (claimError) {
    return ok();
  }

  try {
    const answer = await answerInMeeting(
      db,
      session.tenant_id,
      assistantName,
      speaker,
      text,
    );
    if (!answer) {
      return ok();
    }
    const agent = await loadCarmenAgent(db, session.tenant_id, {
      activeOnly: false,
    }).catch(() => null);
    const mp3 = await speakMp3(
      answer,
      agent?.voice ?? null,
      await orgSpeechKeys(db, session.tenant_id),
    );
    if (mp3) {
      await sendRecallAudio(botId, toBase64(mp3));
    }
  } catch (e) {
    console.error(LOG, "reply failed", e instanceof Error ? e.message : e);
  }
  return ok();
}
