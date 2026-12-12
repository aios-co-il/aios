// The brain env, process env and stored rows of one direct.ts characterization
// scenario, drawn from its seeded random source in a fixed order.

import {
  SESSION_ROW,
  TOKENS,
  TRIGGERS,
} from "./direct-answers.test-fixture.ts";

export type Rand = () => number;

export function prng(seed: number): Rand {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function pick<T>(r: Rand, list: Array<T>): T {
  return list[Math.floor(r() * list.length)];
}

type Flag = [string, number, Array<string>];

/** Sets each flag with its chance; a flag with several values picks one. */
function flags(r: Rand, list: Array<Flag>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, chance, values] of list) {
    if (r() < chance) {
      out[key] = values.length === 1 ? values[0] : pick(r, values);
    }
  }
  return out;
}

export function brainEnv(r: Rand): Record<string, string> {
  const brain = flags(r, [["CURSOR_API_KEY", 0.75, ["cur-key"]]]);
  if (r() < 0.4) {
    brain.GROK_BOT_WEBHOOK_URL = "https://grok.test/hook";
    brain.GROK_BOT_WEBHOOK_KEY = r() < 0.8 ? "gk" : " ";
  }
  return {
    ...brain,
    ...flags(r, [
      ["CLAUDE_ROUTINE_ID", 0.8, ["rt_1"]],
      ["CLAUDE_ROUTINE_TOKEN", 0.8, ["rt-token"]],
      ["CLAUDE_SESSION_WORKER", 0.5, ["1"]],
      ["CLAUDE_SESSION_IDLE_HOURS", 0.3, ["2", "x", "0"]],
      ["CURSOR_DIRECT_ALLOW_CREATE", 0.3, ["true", "false"]],
      ["CURSOR_DIRECT_STICKY", 0.3, ["true"]],
      ["CURSOR_DIRECT_AGENT_ID", 0.2, ["bc-env9"]],
      ["CHATGPT_WORK_AGENT_TRIGGER_ID", 0.7, TRIGGERS],
      ["CHATGPT_WORK_AGENT_TOKEN", 0.7, TOKENS],
      ["CODEX_WORK_AGENT_TRIGGER_ID", 0.3, TRIGGERS],
    ]),
  };
}

export function processEnv(r: Rand): Record<string, string> {
  return flags(r, [
    ["AGENT_CHANNEL_CALLBACK_SECRET", 0.85, ["cb-secret"]],
    ["CODEX_USE_OPENAI_API", 0.2, ["true"]],
    ["GROK_MODEL_ID", 0.3, ["grok-x"]],
    ["CURSOR_MODEL_ID", 0.3, ["composer-2", "gpt-5"]],
    ["CURSOR_CLOUD_ENV_NAME", 0.3, ["aios-env"]],
    ["GROK_CLOUD_ENV_NAME", 0.2, ["grok-env"]],
    ["CLAUDE_ROUTINE_BETA", 0.2, ["beta-x"]],
    ["APP_ENV", 0.3, ["staging", "production"]],
  ]);
}

export function storedRows(r: Rand): Record<string, unknown> {
  const rows: Record<string, unknown> = {};
  if (r() < 0.4) {
    rows["GET agent_channel_sessions"] = [SESSION_ROW];
  }
  if (r() < 0.4) {
    rows["GET claude_session_messages"] = [
      {
        id: "m1",
        cloud_session_id: "cse_open",
        created_at: "2026-12-12T00:30:00.000Z",
        status: pick(r, ["sent", "sent", "queued"]),
      },
    ];
  }
  if (r() < 0.4) {
    rows["GET tenants"] = [
      { id: "t1", name: "Acme", settings: { carmen: { voice: "warm" } } },
    ];
  }
  return rows;
}

export function failures(r: Rand): Array<string> {
  if (r() >= 0.15) {
    return [];
  }
  return [
    pick(r, [
      "POST agent_channel_sessions",
      "PATCH agent_channel_sessions",
      "POST agent_action_log",
      "POST claude_session_messages",
      "GET claude_session_messages",
    ]),
  ];
}
