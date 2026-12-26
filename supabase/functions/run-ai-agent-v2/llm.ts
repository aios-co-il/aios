import {
  readChatCompletion,
  InvalidModelResponseError,
} from "./llm-response.ts";

const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY");
const AI_GATEWAY_URL = "https://api.openai.com/v1/chat/completions";

/** Request the next ReAct choice and token usage from the model. */
export async function callLLM(
  model: string,
  messages: Array<RunMessage>,
  openaiTools: Array<OpenAITool>,
) {
  const t0 = Date.now();
  const resp = await fetch(AI_GATEWAY_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${OPENAI_API_KEY}`,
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
