/**
 * The keys screen's "prepare a voice agent" button: checks the keys an org saved, and copies AIOS's
 * live-call agent (its settings, tools and voices) into the org's own ElevenLabs account, so the
 * org keeps the same voice calls once it runs on its own keys. Pressing it again updates the agent
 * it made. It works whichever keys the org runs on now, so the agent can be ready before the
 * switch. Super admins only: it reads the org's keys and AIOS's agent.
 */
import {
  savedKey,
  type KeySettings,
} from "../_shared/org-keys/key-settings.ts";
import type { OrgVoiceAgent } from "../_shared/org-voice-agent/store.ts";
import { asUuidOrNull } from "../_shared/uuid.ts";
import { ElevenLabsError, elevenLabsApi } from "./eleven-api.ts";
import {
  type AccountPlan,
  elevenLabsPlan,
  type KeyState,
  openAiKeyState,
} from "./key-check.ts";
import { prepareAgent } from "./prepare.ts";

/** What the screen shows: the state of both keys, and the agent or why there is none. */
export type AgentReport = {
  openai: KeyState;
  elevenlabs: KeyState;
  plan: AccountPlan | null;
  /** Labels of the voices the agent can speak with, and of those the account did not get. */
  voices: Array<string>;
  missingVoices: Array<string>;
  ready: boolean;
  /** ElevenLabs' own reason when the copy failed. */
  problem: string | null;
};

export type Deps = {
  caller: () => Promise<string | null>;
  isSuperAdmin: (userId: string) => Promise<boolean>;
  /** The org's saved `llm` settings, whichever keys it runs on. */
  savedSettings: (tenantId: string) => Promise<KeySettings>;
  savedAgent: (tenantId: string) => Promise<OrgVoiceAgent | null>;
  save: (tenantId: string, agent: OrgVoiceAgent) => Promise<void>;
  /** AIOS's own account and the agent that is copied. */
  template: { apiKey: string; agentId: string };
  fetcher: typeof fetch;
};

type Reply = { status: number; body: AgentReport | { error: string } };

const LOG = "[org-voice-agent]";

export async function handleOrgVoiceAgent(
  request: unknown,
  deps: Deps,
): Promise<Reply> {
  try {
    const userId = await deps.caller();
    if (!userId) {
      return refuse(401, "unauthorized");
    }
    if (!(await deps.isSuperAdmin(userId))) {
      return refuse(403, "super_admin_only");
    }
    const tenantId = asUuidOrNull(
      (request as { tenant_id?: unknown } | null)?.tenant_id,
    );
    if (!tenantId) {
      return refuse(400, "missing_tenant_id");
    }
    return { status: 200, body: await report(tenantId, deps) };
  } catch (e) {
    console.error(`${LOG} failed`, e instanceof Error ? e.message : e);
    return refuse(500, "failed");
  }
}

function refuse(status: number, error: string): Reply {
  return { status, body: { error } };
}

/** Checks both keys, and prepares the agent when the ElevenLabs one works. */
async function report(tenantId: string, deps: Deps): Promise<AgentReport> {
  const settings = await deps.savedSettings(tenantId);
  const apiKey = savedKey(settings, "elevenlabs_api_key");
  const [openai, elevenlabs] = await Promise.all([
    openAiKeyState(savedKey(settings, "openai_api_key"), deps.fetcher),
    elevenLabsPlan(apiKey, deps.fetcher),
  ]);
  const checked: AgentReport = {
    openai,
    elevenlabs: elevenlabs.state,
    plan: elevenlabs.plan,
    voices: [],
    missingVoices: [],
    ready: false,
    problem: null,
  };
  if (!apiKey || elevenlabs.state !== "ok") {
    return checked;
  }
  if (!deps.template.apiKey || !deps.template.agentId) {
    return { ...checked, problem: "AIOS's own agent is not configured here" };
  }
  try {
    const { voices, missingVoices } = await prepareAgent({
      ours: elevenLabsApi(deps.template.apiKey, deps.fetcher),
      theirs: elevenLabsApi(apiKey, deps.fetcher),
      templateId: deps.template.agentId,
      before: await deps.savedAgent(tenantId),
      save: (agent) => deps.save(tenantId, agent),
    });
    return { ...checked, voices, missingVoices, ready: true };
  } catch (e) {
    if (!(e instanceof ElevenLabsError)) {
      throw e;
    }
    console.error(`${LOG} copy failed for ${tenantId}: ${e.message}`);
    return { ...checked, problem: e.message };
  }
}
