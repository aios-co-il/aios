// How a chat request and its answer look on the wire, per kind of provider.

export type WireAnswer = { text: string; tokensIn: number; tokensOut: number };

export type Wire = {
  headers: (key: string) => Record<string, string>;
  body: (model: string, prompt: string, jsonMode?: boolean) => object;
  /** The answer in a provider's JSON; empty text when it holds no complete one. */
  answer: (json: AnthropicReply & OpenAiReply) => WireAnswer;
};

type OpenAiReply = {
  choices?: Array<{ message?: { content?: unknown } }>;
  usage?: { prompt_tokens?: number; completion_tokens?: number };
};

type AnthropicReply = {
  content?: Array<{ type: string; text?: string }>;
  stop_reason?: string;
  usage?: { input_tokens?: number; output_tokens?: number };
};

const ANTHROPIC_MAX_TOKENS = 8_000;

/** OpenAI's chat completions, which Gemini and OpenRouter also speak. */
export const openAiWire: Wire = {
  headers: (key) => ({ Authorization: `Bearer ${key}` }),
  body: (model, prompt, jsonMode) => ({
    model,
    messages: [{ role: "user", content: prompt }],
    ...(jsonMode ? { response_format: { type: "json_object" } } : {}),
  }),
  answer: (json) => {
    const text = json?.choices?.[0]?.message?.content;
    return {
      text: typeof text === "string" ? text : "",
      tokensIn: Number(json?.usage?.prompt_tokens) || 0,
      tokensOut: Number(json?.usage?.completion_tokens) || 0,
    };
  },
};

/**
 * Anthropic's Messages API. Thinking is off, since these are short rewrites a person waits for.
 * It has no JSON mode: a caller that needs JSON says so in the prompt.
 */
export const anthropicWire: Wire = {
  headers: (key) => ({ "x-api-key": key, "anthropic-version": "2023-06-01" }),
  body: (model, prompt) => ({
    model,
    max_tokens: ANTHROPIC_MAX_TOKENS,
    thinking: { type: "disabled" },
    messages: [{ role: "user", content: prompt }],
  }),
  answer: (json) => {
    // A refusal or an answer cut at the limit is not a rewrite: the next link takes over.
    const complete = json?.stop_reason === "end_turn";
    return {
      text: complete
        ? (json.content ?? []).map((block) => block.text ?? "").join("")
        : "",
      tokensIn: Number(json?.usage?.input_tokens) || 0,
      tokensOut: Number(json?.usage?.output_tokens) || 0,
    };
  },
};
