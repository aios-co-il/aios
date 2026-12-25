export const LLM_FALLBACK_ORDER = [
  "google/gemini-3-flash-preview",
  "anthropic/claude-sonnet-4-6",
];

// The chat's fast lane after the org's OpenRouter brain: OpenAI first, then Gemini, each on the
// tenant's own key. A model whose key is missing, or whose call fails, gives way to the next.
export const FAST_LANE_MODELS = ["openai/gpt-5.4", LLM_FALLBACK_ORDER[0]];
