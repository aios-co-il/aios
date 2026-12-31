/** The ElevenLabs agent that takes an org's app calls in its own account (`org_voice_agents`). */
import { isRecord } from "../is-record.ts";
import type { DbClient } from "../supabase-clients.ts";

/** `voices`: the app's voice key ("dalit") to the voice id in the org's account. */
export type OrgVoiceAgent = { agentId: string; voices: Record<string, string> };

/** The org's agent, or null when none was prepared. `tenantId` must be trusted. Throws on a failed read. */
export async function readOrgVoiceAgent(
  db: Pick<DbClient, "from">,
  tenantId: string,
): Promise<OrgVoiceAgent | null> {
  const { data, error } = await db
    .from("org_voice_agents")
    .select("agent_id, voices")
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (error) {
    throw new Error(`org voice agent read failed: ${error.message}`);
  }
  return data
    ? { agentId: data.agent_id, voices: voiceIds(data.voices) }
    : null;
}

/** Saves the org's agent over the one it had. Throws when it was not saved. */
export async function saveOrgVoiceAgent(
  db: Pick<DbClient, "from">,
  tenantId: string,
  agent: OrgVoiceAgent,
): Promise<void> {
  const { error } = await db.from("org_voice_agents").upsert({
    tenant_id: tenantId,
    agent_id: agent.agentId,
    voices: agent.voices,
  });
  if (error) {
    throw new Error(`org voice agent save failed: ${error.message}`);
  }
}

function voiceIds(value: unknown): Record<string, string> {
  return Object.fromEntries(
    Object.entries(isRecord(value) ? value : {}).filter(
      (entry): entry is [string, string] => typeof entry[1] === "string",
    ),
  );
}
