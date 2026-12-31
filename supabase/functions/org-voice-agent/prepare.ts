/** Copies AIOS's live-call agent into an org's ElevenLabs account, or updates the copy it has. */
import { ELEVENLABS_VOICES } from "../_shared/carmen/voices/elevenlabs-voices.ts";
import type { OrgVoiceAgent } from "../_shared/org-voice-agent/store.ts";
import {
  type ElevenLabsApi,
  ElevenLabsError,
  textField,
} from "./eleven-api.ts";
import { agentBody, type AgentTemplate, readTemplate } from "./template.ts";
import { agentTools, copyTools } from "./tools.ts";
import { type AccountVoices, addVoices } from "./voices.ts";

/** The voice of a call that names none the account has: Dalit, as in AIOS's app. */
const MAIN_VOICE = "dalit";

type Copy = {
  /** AIOS's account; only read from. */
  ours: ElevenLabsApi;
  /** The org's account. */
  theirs: ElevenLabsApi;
  templateId: string;
  /** The agent an earlier run made. */
  before: OrgVoiceAgent | null;
  save: (agent: OrgVoiceAgent) => Promise<void>;
};

/** The labels of the voices the org's agent has and lacks. A failed run removes what it created. */
export async function prepareAgent(
  copy: Copy,
): Promise<{ voices: Array<string>; missingVoices: Array<string> }> {
  const { ours, theirs, before } = copy;
  const template = readTemplate(
    await ours("GET", `/v1/convai/agents/${copy.templateId}`),
  );
  const voices = await addVoices(ours, theirs, before?.voices ?? {});
  const voiceId = mainVoice(voices);
  const existing = before && (await existingAgent(theirs, before.agentId));
  const created: Array<string> = [];
  try {
    const agentId = await writeAgent(
      theirs,
      template,
      voiceId,
      before && existing ? { id: before.agentId, agent: existing } : null,
      (path) => created.push(path),
    );
    await copy.save({ agentId, voices: voices.ids });
  } catch (e) {
    await undo(theirs, created);
    throw e;
  }
  return {
    voices: ELEVENLABS_VOICES.filter(({ id }) => voices.ids[id]).map(
      ({ label }) => label,
    ),
    missingVoices: voices.missing.map(({ label }) => label),
  };
}

async function writeAgent(
  api: ElevenLabsApi,
  template: AgentTemplate,
  voiceId: string,
  existing: { id: string; agent: Record<string, unknown> } | null,
  created: (path: string) => void,
): Promise<string> {
  const current = existing
    ? await agentTools(api, existing.agent)
    : new Map<string, string>();
  const toolIds = await copyTools(api, template.tools, current, created);
  const body = agentBody(template, toolIds, voiceId);
  if (existing) {
    await api("PATCH", `/v1/convai/agents/${existing.id}`, body);
    return existing.id;
  }
  const made = await api("POST", "/v1/convai/agents/create", body);
  const id = textField(made, "agent_id");
  created(`/v1/convai/agents/${id}`);
  return id;
}

function mainVoice({ ids, missing }: AccountVoices): string {
  const id = ids[MAIN_VOICE] ?? Object.values(ids)[0];
  if (!id) {
    throw new ElevenLabsError(
      `no voice could be added: ${missing[0]?.reason ?? "unknown reason"}`,
    );
  }
  return id;
}

/** The agent as it is in the account, or null when it is gone (deleted, or the key's account changed). */
async function existingAgent(
  api: ElevenLabsApi,
  agentId: string,
): Promise<Record<string, unknown> | null> {
  try {
    return await api("GET", `/v1/convai/agents/${agentId}`);
  } catch (e) {
    if (e instanceof ElevenLabsError && e.status === 404) {
      return null;
    }
    throw e;
  }
}

/** Removes what a failed run created, the agent before its tools, so a retry starts clean. */
async function undo(api: ElevenLabsApi, paths: Array<string>): Promise<void> {
  for (const path of paths.toReversed()) {
    await api("DELETE", path).catch((e: Error) =>
      console.error(`[org-voice-agent] left behind: ${e.message}`),
    );
  }
}
