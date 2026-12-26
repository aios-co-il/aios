/**
 * Carmen's reply as a WhatsApp voice note over a Manus line. Only server code
 * that holds this project's service-role key may call it (AIO-246): the
 * function runs with `verify_jwt = false`, so the check lives here.
 *
 * The note leaves only from the line that received the message, named by
 * `integration_id` (AIO-654): with no such active Manus line of the tenant it
 * is not sent, never from another line.
 *
 * The voice is the line's (line-voice.ts), never the caller's: the main line
 * speaks the organization's Carmen voice, a personal line its owner's pick.
 *
 * A recorded note (a Claude project's ogg/opus answer, aios#1671) comes as
 * `audio_url`, a short-lived https link the gateway fetches as it is: no
 * speech, no copy here.
 *
 * AIOS pays for the speech, so each organization has a daily number of spoken
 * notes; past it no note is sent and the text the caller already sent stands. An
 * organization that chose its own keys (speech-keys.ts) pays itself and has no limit.
 *
 * POST body: { tenant_id: string, integration_id: string, to: string,
 * text: string } or { …, audio_url: string } instead of text
 */
import { isServiceRoleRequest } from "../_shared/auth/edge-caller-auth.ts";
import type { CarmenConnectionRole } from "../_shared/carmen-connection-role.ts";
import { DEFAULT_SPEECH_VOICE } from "../_shared/carmen/voices/voice-choice.ts";
import type { OrgSpeechKeys } from "../_shared/voice/speech-keys.ts";
import {
  gatewayRefusedResponse,
  isLineGatewayRefusedError,
} from "../_shared/wa-gateway/line-gateway-url.ts";
import { readRequest, type VoiceNoteRequest } from "./request.ts";

/** The Manus line a voice note leaves from, with what the gateway needs. */
export type VoiceLine = {
  id: string;
  tenantId: string;
  /** tenant_integrations.user_id: on a secondary line, its owner. */
  ownerUserId: string | null;
  /** "primary" is the organization's main Carmen line; "secondary" a personal one. */
  role: CarmenConnectionRole;
  apiKey: string;
  instanceId: string;
  gatewayUrl: string | null;
};

/** What the handler reads, speaks, stores and sends through; injected so tests use fakes. */
export type VoiceNoteDeps = {
  serviceRoleKey: string;
  /** The tenant's active Manus line with this id, or null. */
  loadLine: (
    tenantId: string,
    integrationId: string,
  ) => Promise<VoiceLine | null>;
  /** The voice the line speaks (chooseLineVoice). */
  lineVoice: (line: VoiceLine) => Promise<string>;
  /** The text as it is said (speakable), with the pronunciations of the line's tenant. */
  spoken: (text: string, tenantId: string) => Promise<string>;
  /** Takes one of the org's spoken notes for today; false when none is left. */
  claimNote: (tenantId: string) => Promise<boolean>;
  /** The org's own speech keys when it chose to pay itself, else null for AIOS's. */
  orgKeys: (tenantId: string) => Promise<OrgSpeechKeys | null>;
  speak: (
    text: string,
    voice: string,
    orgKeys: OrgSpeechKeys | null,
  ) => Promise<Uint8Array | null>;
  /** Stores the audio and returns the URL the gateway fetches it from. */
  storeAudio: (tenantId: string, audio: Uint8Array) => Promise<string>;
  /** Sends the stored file from the line; false when the gateway rejects it. */
  sendFile: (line: VoiceLine, to: string, fileUrl: string) => Promise<boolean>;
};

/** The request handler: caller check, request, line, speech, upload, send. */
export function createVoiceNoteHandler(
  deps: VoiceNoteDeps,
): (req: Request) => Promise<Response> {
  return async (req) => {
    if (
      !isServiceRoleRequest(
        req.headers.get("Authorization"),
        deps.serviceRoleKey,
      )
    ) {
      console.warn(
        "[send-manus-wa-voice] refused a caller without the service-role key",
      );
      return json({ error: "Unauthorized" }, 401);
    }

    try {
      const request = await readRequest(req);
      if (!request) {
        console.warn(
          "[send-manus-wa-voice] no voice note: tenant_id, integration_id, to, or text or an https audio_url missing",
        );
        return json(
          {
            error:
              "tenant_id, integration_id, to and text (or an https audio_url) are required",
          },
          400,
        );
      }

      return await sendVoiceNote(deps, request);
    } catch (error) {
      if (isLineGatewayRefusedError(error)) {
        return gatewayRefusedResponse(error, CORS_JSON);
      }
      console.error("[send-manus-wa-voice] failed", error);
      return json({ error: "Internal error" }, 500);
    }
  };
}

/** Speaks the text, stores the audio and sends it from the line. */
async function sendVoiceNote(
  deps: VoiceNoteDeps,
  request: VoiceNoteRequest,
): Promise<Response> {
  const line = await deps.loadLine(request.tenantId, request.integrationId);
  if (!line) {
    console.error(
      `[send-manus-wa-voice] no voice note: line ${request.integrationId} is not an active Manus line of tenant ${request.tenantId} with a key and an instance`,
    );
    return json({ error: "Line not available" }, 404);
  }

  if (request.audioUrl) {
    if (!(await deps.sendFile(line, request.to, request.audioUrl))) {
      return json({ error: "gateway rejected voice send" }, 502);
    }
    return json({ success: true });
  }

  const orgKeys = await deps.orgKeys(line.tenantId);
  if (!orgKeys && !(await deps.claimNote(line.tenantId))) {
    console.warn(
      `[send-manus-wa-voice] no voice note: tenant ${line.tenantId} used its spoken notes for today`,
    );
    return json({ error: "Daily voice limit reached" }, 429);
  }

  const audio = await speakInLineVoice(
    deps,
    line,
    await deps.spoken(request.text, line.tenantId),
    orgKeys,
  );
  if (!audio) {
    console.error(
      `[send-manus-wa-voice] no voice note: text-to-speech failed (line ${line.id})`,
    );
    return json({ error: "TTS failed" }, 502);
  }

  const fileUrl = await deps.storeAudio(request.tenantId, audio);
  if (!(await deps.sendFile(line, request.to, fileUrl))) {
    return json({ error: "gateway rejected voice send" }, 502);
  }

  return json({ success: true });
}

/**
 * The text spoken in the line's voice; when text-to-speech refuses that voice,
 * the default voice once more, logged. Null when neither is spoken.
 */
async function speakInLineVoice(
  deps: VoiceNoteDeps,
  line: VoiceLine,
  text: string,
  orgKeys: OrgSpeechKeys | null,
): Promise<Uint8Array | null> {
  const voice = await deps.lineVoice(line);
  const audio = await deps.speak(text, voice, orgKeys);
  if (audio || voice === DEFAULT_SPEECH_VOICE) {
    return audio;
  }

  console.warn(
    `[send-manus-wa-voice] text-to-speech refused voice "${voice}" (line ${line.id}); speaking ${DEFAULT_SPEECH_VOICE}`,
  );
  return await deps.speak(text, DEFAULT_SPEECH_VOICE, orgKeys);
}

const CORS_JSON = {
  "Access-Control-Allow-Origin": "*",
  "Content-Type": "application/json",
};

/** A JSON response. */
function json(body: Record<string, unknown>, status = 200): Response {
  return Response.json(body, { status, headers: CORS_JSON });
}
