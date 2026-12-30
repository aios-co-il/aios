import { mediaKeys, requireKey } from "../_shared/org-keys/media-keys.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import {
  readChatCompletion,
  InvalidModelResponseError,
} from "./llm-response.ts";

const AI_GATEWAY_URL = "https://api.openai.com/v1/chat/completions";

/** The model on the OpenAI key the run's org runs on. `tenantId` comes from the run's row. */
export async function orgModel(db: DbClient, tenantId: string, model: string) {
  const key = requireKey(await mediaKeys(db, tenantId), "OpenAI");
  return (messages: Array<RunMessage>, tools: Array<OpenAITool>) =>
    callLLM(key, model, messages, tools);
}

/** Request the next ReAct choice and token usage from the model. */
async function callLLM(
  key: string,
  model: string,
  messages: Array<RunMessage>,
  openaiTools: Array<OpenAITool>,
) {
  const t0 = Date.now();
  const resp = await fetch(AI_GATEWAY_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      messages,
      tools: openaiTools.length ? openaiTools : undefined,
      tool_choice: openaiTools.length ? "auto" : undefined,
    }),
  });
  const duration_ms = Date.now() - t0;
  if (!resp.ok) {
    const text = await resp.text();
    throw new Error(`LLM ${resp.status}: ${text}`);
  }

  const raw = await resp.json().catch((error: unknown) => {
    if (!(error instanceof SyntaxError)) {
      throw error;
    }

    console.warn("[run-ai-agent-v2] rejected invalid model JSON");
    throw new InvalidModelResponseError();
  });
  const data = readChatCompletion(raw);

  return {
    choice: { message: data.message },
    usage: data.usage ?? {},
    duration_ms,
  };
}

/** OpenAI-compatible function call recorded in the conversation. */
interface ToolCall {
  id?: string;
  type?: string;
  extra_content?: Record<string, unknown>;
  function?: { name?: string; arguments?: string };
}

/** A message sent to the provider, including tool observations. */
export interface RunMessage {
  role: string;
  content?: string | null;
  tool_calls?: Array<ToolCall>;
  tool_call_id?: string;
}

/** Provider tool definition. JSON Schema is an opaque provider document. */
interface OpenAITool {
  type: string;
  function: { name: string; description: string; parameters: unknown };
}
