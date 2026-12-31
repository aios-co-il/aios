/** What is copied of AIOS's agent into an org's account. */
import { isRecord } from "../_shared/is-record.ts";
import { ElevenLabsError } from "./eleven-api.ts";

type Json = Record<string, unknown>;

export type AgentTemplate = {
  /** The agent's settings without its tools, voice and other account-bound references. */
  conversation: Json;
  /** What the app may change per call (persona, greeting, voice). */
  overrides: unknown;
  /** The tools the app itself runs. */
  tools: Array<Json & { name: string }>;
};

/** Settings that point at things in AIOS's account, which an org's account cannot reach. */
const ACCOUNT_BOUND = [
  "mcp_server_ids",
  "native_mcp_server_ids",
  "knowledge_base",
];

/** Reads the agent as ElevenLabs returns it. Throws when it holds something a copy would lose. */
export function readTemplate(agent: Json): AgentTemplate {
  const conversation = structuredClone(record(agent.conversation_config));
  const persona = record(conversation.agent);
  const prompt = record(persona.prompt);
  const tts = record(conversation.tts);
  const tools = Array.isArray(prompt.tools) ? prompt.tools.map(clientTool) : [];
  const ids = Array.isArray(prompt.tool_ids) ? prompt.tool_ids.length : 0;
  const lost = [
    ...ACCOUNT_BOUND.filter((field) => hasItems(prompt[field])),
    ...(prompt.custom_llm ? ["custom_llm"] : []),
    ...(hasItems(tts.pronunciation_dictionary_locators)
      ? ["pronunciation dictionaries"]
      : []),
    ...(tools.length === ids ? [] : ["tools"]),
  ];
  if (lost.length > 0) {
    throw new ElevenLabsError(
      `AIOS's agent holds what cannot be copied: ${lost.join(", ")}`,
    );
  }
  delete prompt.tools;
  delete prompt.tool_ids;
  return {
    conversation,
    overrides: record(agent.platform_settings).overrides,
    tools,
  };
}

/** The body that creates or updates the org's agent. Calls open only through a signed URL. */
export function agentBody(
  template: AgentTemplate,
  toolIds: Array<string>,
  voiceId: string,
) {
  const { agent, tts, ...conversation } = template.conversation;
  const persona = record(agent);
  return {
    name: "שיחה קולית – AIOS",
    conversation_config: {
      ...conversation,
      tts: { ...record(tts), voice_id: voiceId },
      agent: {
        ...persona,
        prompt: { ...record(persona.prompt), tool_ids: toolIds },
      },
    },
    platform_settings: {
      overrides: template.overrides,
      auth: { enable_auth: true },
    },
  };
}

/** A tool the app runs on the phone; any other kind may carry AIOS's secrets or addresses. */
function clientTool(tool: unknown): Json & { name: string } {
  const config = record(tool);
  if (config.type !== "client" || typeof config.name !== "string") {
    throw new ElevenLabsError(
      `AIOS's agent has a tool that cannot be copied: ${config.name}`,
    );
  }
  return { ...config, name: config.name };
}

function record(value: unknown): Json {
  return isRecord(value) ? value : {};
}

function hasItems(value: unknown): boolean {
  return Array.isArray(value) && value.length > 0;
}
