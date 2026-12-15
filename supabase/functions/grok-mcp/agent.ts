import type { FireResult } from "./webhook.ts";
import { getRepoUrl } from "../_shared/github-repo.ts";
import { DEFAULT_GROK_MODEL } from "./config.ts";
import { cursorFetch, parseAgentResponse } from "../_shared/cursor/client.ts";

export async function createGrokAgent(
  apiKey: string,
  promptText: string,
  opts?: {
    name?: string;
    startingRef?: string;
    omitModel?: boolean;
  },
): Promise<FireResult> {
  const repoUrl = getRepoUrl();
  const startingRef =
    opts?.startingRef || Deno.env.get("CURSOR_STARTING_REF") || "main";
  const envName = Deno.env.get("CURSOR_CLOUD_ENV_NAME") || "";
  const modelId = opts?.omitModel
    ? ""
    : Deno.env.get("GROK_MODEL_ID") || DEFAULT_GROK_MODEL;
  const autoCreatePR =
    (Deno.env.get("CURSOR_AUTO_CREATE_PR") || "true").toLowerCase() !== "false";

  const body: Record<string, unknown> = {
    prompt: { text: promptText },
    autoCreatePR,
    name: (opts?.name || "Carmen → Grok Bot").slice(0, 100),
  };
  if (modelId) {
    body.model = { id: modelId };
  }
  if (envName) {
    body.env = { type: "cloud", name: envName };
  } else {
    body.repos = [{ url: repoUrl, startingRef }];
  }

  const resp = await cursorFetch(apiKey, "https://api.cursor.com/v1/agents", {
    method: "POST",
    body: JSON.stringify(body),
  });
  const raw = await resp.text();
  if (!resp.ok) {
    const looksLikeModel = /model/i.test(raw) && !opts?.omitModel && !!modelId;
    if (looksLikeModel) {
      console.warn(
        `[grok-mcp] model ${modelId} rejected, retrying without model id`,
      );
      return createGrokAgent(apiKey, promptText, { ...opts, omitModel: true });
    }
    let detail = raw.slice(0, 500);
    try {
      detail =
        JSON.parse(raw)?.error?.message || JSON.parse(raw)?.message || detail;
    } catch {
      /* keep */
    }
    throw new Error(`Grok agent create ${resp.status}: ${detail}`);
  }
  const parsed = parseAgentResponse(raw);
  return { ...parsed, reused: false };
}
