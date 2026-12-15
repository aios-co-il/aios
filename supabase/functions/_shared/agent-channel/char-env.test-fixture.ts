// Env isolation for the agent-channel characterization tests: other test
// files in the same Deno process set keys such as OPENAI_API_KEY when they
// load, and the launchers read them, so every key the code reads starts
// unset, the test's base keys are set, and all of them are restored after.

const READ_KEYS = [
  "AGENT_CHANNEL_CALLBACK_SECRET",
  "AGENT_CHANNEL_MCP_BEARER",
  "APP_ENV",
  "CHATGPT_WORK_AGENT_ACCESS_TOKEN",
  "CHATGPT_WORK_AGENT_API_TRIGGER_ID",
  "CHATGPT_WORK_AGENT_TOKEN",
  "CHATGPT_WORK_AGENT_TRIGGER_ID",
  "CHATGPT_WORK_AGENT_WORKFLOW_ID",
  "CLAUDE_ROUTINE_BETA",
  "CLAUDE_ROUTINE_ID",
  "CLAUDE_ROUTINE_TOKEN",
  "CLAUDE_SESSION_IDLE_HOURS",
  "CLAUDE_SESSION_WORKER",
  "CODEX_USE_OPENAI_API",
  "CODEX_WORK_AGENT_TOKEN",
  "CODEX_WORK_AGENT_TRIGGER_ID",
  "CURSOR_API_KEY",
  "CURSOR_AUTO_CREATE_PR",
  "CURSOR_CLOUD_ENV_NAME",
  "CURSOR_DIRECT_AGENT_ID",
  "CURSOR_DIRECT_ALLOW_CREATE",
  "CURSOR_DIRECT_STICKY",
  "CURSOR_MCP_BEARER",
  "CURSOR_MODEL_ID",
  "CURSOR_STARTING_REF",
  "CURSOR_STICKY_AGENT_ID",
  "GROK_BOT_API_KEY",
  "GROK_BOT_WEBHOOK_KEY",
  "GROK_BOT_WEBHOOK_URL",
  "GROK_CLOUD_ENV_NAME",
  "GROK_MCP_BEARER",
  "GROK_MODEL_ID",
  "OPENAI_API_KEY",
  "VITE_APP_ENV",
  "WORKSPACE_AGENT_TRIGGER_ID",
];

/** Clears the read keys, sets `base`; the returned function restores both. */
export function isolateEnv(base: Record<string, string>): () => void {
  const keys = [...new Set([...READ_KEYS, ...Object.keys(base)])];
  const saved = keys.map((k) => [k, Deno.env.get(k)] as const);
  for (const k of READ_KEYS) {
    Deno.env.delete(k);
  }
  for (const [k, v] of Object.entries(base)) {
    Deno.env.set(k, v);
  }
  return () => {
    for (const [k, v] of saved) {
      if (v === undefined) {
        Deno.env.delete(k);
      } else {
        Deno.env.set(k, v);
      }
    }
  };
}
