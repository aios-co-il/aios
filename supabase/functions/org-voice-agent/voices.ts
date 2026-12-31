/** The app's voices (elevenlabs-voices.ts), added from the Voice Library to an org's account. */
import {
  ELEVENLABS_VOICES,
  type ElevenLabsVoice,
} from "../_shared/carmen/voices/elevenlabs-voices.ts";
import { isRecord } from "../_shared/is-record.ts";
import {
  type ElevenLabsApi,
  ElevenLabsError,
  textField,
} from "./eleven-api.ts";

export type AccountVoices = {
  /** The app's voice key to the voice id in the account. */
  ids: Record<string, string>;
  /** Why each missing voice was not added, by its label. */
  missing: Array<{ label: string; reason: string }>;
};

/** Adds the voices the account lacks. `before`: the ids an earlier run got. */
export async function addVoices(
  ours: ElevenLabsApi,
  theirs: ElevenLabsApi,
  before: Record<string, string>,
): Promise<AccountVoices> {
  const held = await heldVoices(theirs, [
    ...ELEVENLABS_VOICES.map((voice) => voice.voiceId),
    ...Object.values(before),
  ]);
  const result: AccountVoices = { ids: {}, missing: [] };
  for (const voice of ELEVENLABS_VOICES) {
    const known = [before[voice.id], voice.voiceId].find((id) => held.has(id));
    try {
      result.ids[voice.id] = known ?? (await addVoice(ours, theirs, voice));
    } catch (e) {
      if (!(e instanceof ElevenLabsError)) {
        throw e;
      }
      console.warn(`[org-voice-agent] ${voice.id} not added: ${e.message}`);
      result.missing.push({ label: voice.label, reason: e.message });
    }
  }
  return result;
}

/** Which of these voices the account already has. */
async function heldVoices(
  api: ElevenLabsApi,
  ids: Array<string>,
): Promise<Set<unknown>> {
  const query = new URLSearchParams({ page_size: "100" });
  for (const id of new Set(ids)) {
    query.append("voice_ids", id);
  }
  return new Set(
    records((await api("GET", `/v2/voices?${query}`)).voices).map(
      (voice) => voice.voice_id,
    ),
  );
}

async function addVoice(
  ours: ElevenLabsApi,
  theirs: ElevenLabsApi,
  voice: ElevenLabsVoice,
): Promise<string> {
  const owner = await libraryOwner(ours, voice.voiceId);
  const added = await theirs(
    "POST",
    `/v1/voices/add/${owner}/${voice.voiceId}`,
    { new_name: voice.label },
  );
  return textField(added, "voice_id");
}

/** The public id of the voice's owner in the Voice Library, which adding a voice asks for. */
async function libraryOwner(
  ours: ElevenLabsApi,
  voiceId: string,
): Promise<string> {
  const { sharing } = await ours("GET", `/v1/voices/${voiceId}`);
  if (isRecord(sharing) && typeof sharing.public_owner_id === "string") {
    return encodeURIComponent(sharing.public_owner_id);
  }
  throw new ElevenLabsError("the voice is not in the Voice Library");
}

function records(value: unknown): Array<Record<string, unknown>> {
  return Array.isArray(value) ? value.filter(isRecord) : [];
}
