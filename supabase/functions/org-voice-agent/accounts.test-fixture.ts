/** Two fake ElevenLabs accounts behind one fetch, told apart by key: AIOS's with the agent to copy, and an org's. */
import { ELEVENLABS_VOICES } from "../_shared/carmen/voices/elevenlabs-voices.ts";

export const OUR_KEY = "sk_ours_0123456789abcdef";
export const ORG_KEY = "sk_org_0123456789abcdef";
export const ORG_OPENAI_KEY = "sk-proj-0123456789abcdef";

const TOOLS = ["ask_carmen", "set_reminder"].map((name) => ({
  type: "client",
  name,
  parameters: { type: "object", required: [] },
}));

export const TEMPLATE = {
  agent_id: "agent_ours",
  conversation_config: {
    tts: { model_id: "eleven_v4_turbo", voice_id: "ours" },
    conversation: { max_duration_seconds: 600 },
    agent: {
      language: "he",
      prompt: { llm: "gemini", tool_ids: ["t1", "t2"], tools: TOOLS },
    },
  },
  platform_settings: {
    overrides: { conversation_config_override: { tts: { voice_id: true } } },
    auth: { enable_auth: false },
    call_limits: { daily_limit: 5 },
  },
};

type Body = Record<string, unknown>;

/** `refuse`: a path part the org's account answers 402 to. `openai`: what OpenAI answers. */
export function accounts(
  options: { template?: unknown; refuse?: string; openai?: Response } = {},
) {
  const calls: Array<string> = [];
  const org = {
    agents: new Map<string, Body>(),
    tools: new Map<string, Body>(),
    voices: new Set<string>(),
  };

  function ours(path: string) {
    if (path.startsWith("/v1/voices/")) {
      return { sharing: { public_owner_id: "owner" } };
    }
    return options.template ?? TEMPLATE;
  }

  function theirs(method: string, path: string, body: Body): Body | null {
    const id = path.split("/").at(-1) ?? "";
    if (path === "/v1/user/subscription") {
      return { tier: "creator", character_count: 10, character_limit: 100 };
    }
    if (path === "/v2/voices") {
      return { voices: [...org.voices].map((voice_id) => ({ voice_id })) };
    }
    if (path.startsWith("/v1/voices/add/owner/")) {
      org.voices.add(id);
      return { voice_id: id };
    }
    const kind = path.includes("/tools") ? "tools" : "agents";
    const kept = org[kind];
    if (method === "POST") {
      const made = `${kind}_${kept.size + 1}`;
      kept.set(made, body);
      return { id: made, agent_id: made };
    }
    if (!kept.has(id)) {
      return null;
    }
    if (method === "DELETE") {
      kept.delete(id);
      return {};
    }
    if (method === "PATCH") {
      kept.set(id, body);
    }
    return kept.get(id) ?? null;
  }

  const fetcher = ((input: string, init: RequestInit = {}) => {
    const url = new URL(input);
    const method = init.method ?? "GET";
    const key = new Headers(init.headers).get("xi-api-key");
    calls.push(
      `${key === OUR_KEY ? "ours" : "theirs"} ${method} ${url.pathname}`,
    );
    if (url.host === "api.openai.com") {
      return Promise.resolve(options.openai ?? Response.json({}));
    }
    if (key === OUR_KEY) {
      return Promise.resolve(Response.json(ours(url.pathname)));
    }
    if (options.refuse && url.pathname.includes(options.refuse)) {
      const detail = { message: "upgrade your plan" };
      return Promise.resolve(Response.json({ detail }, { status: 402 }));
    }
    const body = init.body ? JSON.parse(String(init.body)) : {};
    const answer = theirs(method, url.pathname, body);
    return Promise.resolve(
      Response.json(answer ?? {}, { status: answer ? 200 : 404 }),
    );
  }) as typeof fetch;

  return { fetcher, calls, org };
}

/** The org's account with every voice already in it. */
export function withVoices(fake: ReturnType<typeof accounts>) {
  ELEVENLABS_VOICES.forEach(({ voiceId }) => fake.org.voices.add(voiceId));
  return fake;
}
