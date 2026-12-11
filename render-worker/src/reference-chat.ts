// OpenAI JSON-mode chat for reference analysis, and what its calls cost.
import { responseJson } from "./providers/json.ts";

const OPENAI_URL = "https://api.openai.com/v1/chat/completions";
// gpt-4o-mini list price, USD per 1M tokens.
const PRICE = { in: 0.15, out: 0.6 };

/** USD cost of one gpt-4o-mini call from its token counts (0 when the call reported none). */
export function costOfUsage(usage: ChatUsage | null | undefined) {
  return usage
    ? +(
        ((usage.prompt_tokens ?? 0) * PRICE.in +
          (usage.completion_tokens ?? 0) * PRICE.out) /
        1e6
      ).toFixed(6)
    : 0;
}

/** One JSON-mode chat call; `Answer` names the keys the prompt asks for (not checked). */
export async function chatJson<Answer>(
  openaiKey: string,
  model: string,
  messages: Array<{ role: string; content: unknown }>,
) {
  const response = await fetch(OPENAI_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${openaiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      messages,
      response_format: { type: "json_object" },
      temperature: 0.4,
    }),
  });
  if (!response.ok) {
    throw new Error(
      `${model} ${response.status}: ${(await response.text()).slice(0, 300)}`,
    );
  }
  const data = await responseJson<ChatResponse>(response);
  const value: Answer = JSON.parse(data.choices?.[0]?.message?.content ?? "{}");
  return { value, usage: data.usage ?? null };
}

/** OpenAI token counts for one call. */
interface ChatUsage {
  prompt_tokens?: number;
  completion_tokens?: number;
}

/** POST /v1/chat/completions. */
interface ChatResponse {
  choices: Array<{ message?: { content?: string } }>;
  usage: ChatUsage;
}
