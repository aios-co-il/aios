import type { GeneratedArticle } from "../types.ts";

/** Asks gpt-4o-mini for an article-shaped JSON object, retrying once when the JSON came back truncated. */
export async function requestArticleJson(
  apiKey: string,
  system: string,
  user: string,
  temperature: number,
) {
  try {
    return await requestOnce(apiKey, system, user, temperature);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (!/Unterminated string|Unexpected end|JSON/i.test(message)) {
      throw error;
    }
    // One retry for truncated model JSON.
    return await requestOnce(apiKey, system, user, temperature);
  }
}

/** One chat completion in JSON mode, parsed as an article. */
async function requestOnce(
  apiKey: string,
  system: string,
  user: string,
  temperature: number,
) {
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      response_format: { type: "json_object" },
      temperature,
      max_tokens: 8000,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
  });
  if (!response.ok) {
    throw new Error(`OpenAI ${response.status}: ${await response.text()}`);
  }
  const payload = await response.json();
  return parseGeneratedArticle(payload.choices?.[0]?.message?.content ?? "{}");
}

/** The model's JSON text as an article object. */
function parseGeneratedArticle(value: string): GeneratedArticle {
  const parsed = JSON.parse(value || "{}") as GeneratedArticle;
  if (!parsed || typeof parsed !== "object") {
    throw new Error("OpenAI returned invalid article JSON");
  }
  return parsed;
}
