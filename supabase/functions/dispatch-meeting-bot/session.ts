// The session row and the Recall bot: insert the session, create the bot
// with the picture that loaded meanwhile, and record the outcome.
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import { isRecallPictureError } from "../_shared/recall-picture-error.ts";
import {
  createRecallBot,
  isRecallCreditError,
  RecallApiError,
} from "../_shared/recall.ts";
import { notifyRecallCreditEmpty } from "../_shared/recall-credit-alert.ts";
import type { VoiceBotConfig } from "../_shared/recall-voice.ts";
import { json } from "./http.ts";
import { createBotWithPicture } from "./load-bot-picture.ts";

/** The session's fields as the insert writes them. */
export type SessionInsert = Record<string, unknown> & { tenant_id: string };

/** The new session's id, or the 500 answer when the insert failed. */
export async function insertSession(
  admin: SupabaseClient,
  row: SessionInsert,
): Promise<string | Response> {
  const { data: session, error: insertError } = await admin
    .from("meeting_bot_sessions")
    .insert(row)
    .select("id")
    .single();

  if (insertError || !session) {
    console.error("[dispatch-meeting-bot] insert failed", insertError);
    return json(
      { error: insertError?.message || "Failed to create session" },
      500,
    );
  }
  return session.id;
}

/** What Recall needs to send the bot. */
export interface BotRequest {
  meeting_url: string;
  bot_name: string;
  join_at: string | null;
  tenantId: string;
  /** Live voice: where Recall streams the transcript; null for a silent bot. */
  voice?: VoiceBotConfig | null;
}

/** Short log detail when Recall already echoed a large body in createRecallBot. */
function recallPictureRetryDetail(err: unknown): string {
  if (err instanceof RecallApiError) {
    return `HTTP ${err.status}`;
  }
  return err instanceof Error ? err.name : "error";
}

/** The bot's id, or the 402/502 answer after marking the session failed. */
export async function sendBot(
  admin: SupabaseClient,
  sessionId: string,
  picture: Promise<string | null>,
  { meeting_url, bot_name, join_at, tenantId, voice }: BotRequest,
  createBotImpl: typeof createRecallBot = createRecallBot,
): Promise<string | Response> {
  const botOpts = {
    meeting_url,
    bot_name,
    join_at,
    voice: voice ?? null,
    metadata: { session_id: sessionId, tenant_id: tenantId },
  };
  let bot;
  try {
    bot = await createBotWithPicture(picture, botOpts, createBotImpl);
  } catch (firstErr) {
    let failure: unknown = firstErr;
    const hadPicture = Boolean(await picture);
    if (hadPicture && isRecallPictureError(firstErr)) {
      console.warn(
        "[dispatch-meeting-bot] Recall rejected bot picture, retrying without it",
        recallPictureRetryDetail(firstErr),
      );
      try {
        bot = await createBotImpl({ ...botOpts, picture_jpeg_b64: null });
      } catch (retryErr) {
        failure = retryErr;
      }
    }
    if (!bot) {
      const msg = failure instanceof Error ? failure.message : String(failure);
      await admin
        .from("meeting_bot_sessions")
        .update({ status: "failed", error: msg })
        .eq("id", sessionId);
      if (isRecallCreditError(failure)) {
        await notifyRecallCreditEmpty(admin);
        return json({ error: msg }, 402);
      }
      return json({ error: msg }, 502);
    }
  }

  await admin
    .from("meeting_bot_sessions")
    .update({
      external_bot_id: bot.id,
      status: "joining",
      joined_at: new Date().toISOString(),
    })
    .eq("id", sessionId);
  return bot.id;
}
