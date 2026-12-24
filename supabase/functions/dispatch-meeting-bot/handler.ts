// Dispatch Carmen meeting bot to Zoom / Google Meet / Teams (Recall.ai).
// Supports ad-hoc join via pasted meeting URL (no calendar required).
// deploy: recall 402 WhatsApp alert (2026-08-26)
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { recallApiKey } from "../_shared/recall.ts";
import { loadMeetingBotAssistantName } from "../_shared/meeting-bot/load-assistant.ts";
import {
  defaultMeetingBotTopic,
  meetingBotName,
} from "../_shared/meeting-bot/bot-name.ts";
import { serviceClient } from "../_shared/supabase-clients.ts";
import {
  detectMeetingPlatform,
  isSupportedMeetingUrl,
  normalizeMeetingUrl,
  platformLabel,
} from "../_shared/meeting-url.ts";
import { resolveCaller } from "./caller.ts";
import { corsHeaders, json } from "./http.ts";
import { loadMeetingBotPicture } from "./load-bot-picture.ts";
import { insertSession, sendBot } from "./session.ts";
import { resolveSummaryTarget } from "./summary-target.ts";
import { refuseOutsideTenant } from "./tenant-gate.ts";

/** Waits out an abandoned picture fetch so its warnings stay on this request. */
async function settlePictureLoading(
  picture: Promise<string | null>,
): Promise<void> {
  await picture.catch(() => null);
}

/**
 * Whether this meeting's bot may speak: only when the caller asks (`voice_mode`) and the
 * org's switch is on (tenants.meeting_voice_enabled); otherwise a silent recorder.
 */
async function resolveVoice(
  admin: ReturnType<typeof createClient>,
  tenantId: string,
  requested: unknown,
): Promise<{ mode: "off" | "turn"; webhookUrl: string | null } | Response> {
  if (requested !== "turn") {
    return { mode: "off", webhookUrl: null };
  }
  const { data } = await admin
    .from("tenants")
    .select("meeting_voice_enabled")
    .eq("id", tenantId)
    .maybeSingle();
  if (!data?.meeting_voice_enabled) {
    return json(
      {
        error: "Live meeting voice is not enabled for this organization",
      },
      403,
    );
  }
  return {
    mode: "turn",
    webhookUrl: `${Deno.env.get(
      "SUPABASE_URL",
    )}/functions/v1/meeting-voice-webhook`,
  };
}

/** Sends the bot to the meeting and answers with the session and bot ids. */
export async function handleDispatchMeetingBot(
  req: Request,
): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return json({ error: "Missing authorization" }, 401);
    }

    const body = await req.json();
    const caller = await resolveCaller(authHeader, body);
    if (caller instanceof Response) {
      return caller;
    }
    const { userId, tenantId } = caller;
    const rawUrl = body.meeting_url;
    const join_at = body.join_at;

    if (!tenantId) {
      return json({ error: "tenant_id is required" }, 400);
    }
    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );
    const refused = await refuseOutsideTenant(
      admin,
      { ...caller, tenantId },
      body,
    );
    if (refused) {
      return refused;
    }
    if (!rawUrl?.trim()) {
      return json({ error: "meeting_url is required" }, 400);
    }
    if (!recallApiKey()) {
      return json(
        { error: "Meeting bot is not configured (RECALL_API_KEY)" },
        503,
      );
    }

    const meeting_url = normalizeMeetingUrl(rawUrl);
    const platform = detectMeetingPlatform(meeting_url);
    if (!isSupportedMeetingUrl(meeting_url)) {
      return json(
        {
          error:
            "קישור לא נתמך. נא להדביק קישור Zoom, Google Meet או Microsoft Teams.",
          platform,
        },
        400,
      );
    }

    // The bot joins as this org's identity and persona, not the sender's personal character.
    const assistantName = await loadMeetingBotAssistantName(
      serviceClient(),
      tenantId,
    );
    const botName = meetingBotName(assistantName);
    const target = await resolveSummaryTarget(admin, tenantId, body);
    if (target instanceof Response) {
      return target;
    }

    // The bot's tile is the sender's copywriter Mini Me, from this environment's web app
    // (AIO-668). It loads while the session is prepared, so it does not delay the bot.
    const pictureLoading = loadMeetingBotPicture({
      db: serviceClient(),
      tenantId,
      userId,
      appUrl: Deno.env.get("APP_URL"),
      fetch,
    });

    const voice = await resolveVoice(admin, tenantId, body.voice_mode);
    if (voice instanceof Response) {
      await settlePictureLoading(pictureLoading);
      return voice;
    }

    const sessionId = await insertSession(admin, {
      voice_mode: voice.mode,
      tenant_id: tenantId,
      client_id: body.client_id || null,
      lead_id: body.lead_id || null,
      agency_id: target.agencyId,
      campaigner_ids: target.campaignerIds,
      summary_scope: target.summaryScope,
      meeting_url,
      platform,
      meeting_topic:
        body.meeting_topic || defaultMeetingBotTopic(platform, assistantName),
      status: "scheduled",
      scheduled_start: join_at || new Date().toISOString(),
      created_by: userId,
    });
    if (sessionId instanceof Response) {
      await settlePictureLoading(pictureLoading);
      return sessionId;
    }

    const botId = await sendBot(admin, sessionId, pictureLoading, {
      meeting_url,
      bot_name: botName,
      join_at: join_at || null,
      tenantId,
      voice: voice.webhookUrl ? { webhookUrl: voice.webhookUrl } : null,
    });
    if (botId instanceof Response) {
      return botId;
    }

    return json({
      success: true,
      session_id: sessionId,
      bot_id: botId,
      platform,
      platform_label: platformLabel(platform),
      bot_name: botName,
      message: `${assistantName} מצטרפת ל${platformLabel(
        platform,
      )}. אשרו את "${botName}" בחדר ההמתנה אם נדרש.`,
    });
  } catch (error) {
    console.error("[dispatch-meeting-bot] error:", error);
    return json(
      { error: error instanceof Error ? error.message : "Unknown error" },
      500,
    );
  }
}
