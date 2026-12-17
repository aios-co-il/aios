import { readChatCompletion } from "./llm-response.ts";
import type { RunMessage, OpenAITool } from "./contracts.ts";

const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY") || "";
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
  const data = readChatCompletion(await resp.json());
  return {
    choice: { message: data.message },
    usage: data.usage ?? {},
    duration_ms,
  };
}
