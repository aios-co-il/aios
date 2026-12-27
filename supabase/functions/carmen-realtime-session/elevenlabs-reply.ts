import {
  elevenLabsConfig,
  mintElevenLabsSession,
  readyElevenLabs,
} from "./elevenlabs-session.ts";
import { chooseElevenLabsVoice } from "../_shared/carmen/voices/elevenlabs-voices.ts";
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

/**
 * An ElevenLabs conversation (AIO-505). ElevenLabs has no personal keys, so it runs on the
 * org key and only for callers who may use it (`orgVoiceKeyAllowed`, or their
 * org's key trial). `mayUseOrgKey` takes one of a trial's calls, so it is asked only once
 * ElevenLabs can take the call: a call sent on to OpenAI is counted there.
 */
export async function elevenLabsReply(
  callerId: string,
  mayUseOrgKey: () => Promise<boolean>,
  request: ElevenLabsRequest,
  config = elevenLabsConfig((name) => Deno.env.get(name)),
  fetcher: typeof fetch = fetch,
): Promise<ElevenLabsReply> {
  const ready = await readyElevenLabs(config, fetcher);
  if (!ready.ok) {
    return { status: ready.status, body: { error: ready.error } };
  }
  if (!(await mayUseOrgKey())) {
    return { status: 403, body: { error: "elevenlabs_not_allowed" } };
  }
  const context = await loadSessionContext(callerId, request.tenant_id);
  const result = await mintElevenLabsSession(
    ready.config,
    sessionInstructions(context, await loadCallerAddress(callerId)),
    chooseElevenLabsVoice(request.voice, context.agent?.voice ?? null),
    fetcher,
    sessionGreeting(context),
  );
  return result.ok
    ? { status: 200, body: result.session }
    : { status: result.status, body: { error: result.error } };
}
