import {
  type ElevenLabsConfig,
  mintElevenLabsSession,
  readyElevenLabs,
} from "./elevenlabs-session.ts";
import {
  chooseElevenLabsVoice,
  voiceInAccount,
} from "../_shared/carmen/voices/elevenlabs-voices.ts";
import {
  loadCallerAddress,
  loadSessionContext,
  sessionGreeting,
  sessionInstructions,
} from "./session-context.ts";

/** The request fields an ElevenLabs call reads. */
export type ElevenLabsRequest = {
  voice?: unknown;
  tenant_id?: unknown;
};

/** The HTTP status and JSON body for the app. */
export type ElevenLabsReply = { status: number; body: unknown };

/** Whether the caller may use ElevenLabs, and the account; null when it has no agent to call. */
export type ElevenLabsAccess =
  { allowed: false } | { allowed: true; config: ElevenLabsConfig | null };

/**
 * An ElevenLabs conversation (AIO-505). ElevenLabs has no personal keys, so it runs only on the
 * keys the caller's org runs on (`elevenLabsCallAccess`).
 */
export async function elevenLabsReply(
  callerId: string,
  access: ElevenLabsAccess,
  request: ElevenLabsRequest,
  fetcher: typeof fetch = fetch,
): Promise<ElevenLabsReply> {
  if (!access.allowed) {
    return { status: 403, body: { error: "elevenlabs_not_allowed" } };
  }
  const ready = await readyElevenLabs(access.config, fetcher);
  if (!ready.ok) {
    return { status: ready.status, body: { error: ready.error } };
  }
  const context = await loadSessionContext(callerId, request.tenant_id);
  const chosen = chooseElevenLabsVoice(
    request.voice,
    context.agent?.voice ?? null,
  );
  const { voices } = ready.config;
  const result = await mintElevenLabsSession(
    ready.config,
    sessionInstructions(context, await loadCallerAddress(callerId)),
    voices ? voiceInAccount(chosen, voices) : chosen,
    fetcher,
    sessionGreeting(context),
  );
  return result.ok
    ? { status: 200, body: result.session }
    : { status: result.status, body: { error: result.error } };
}
