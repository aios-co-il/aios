export const FAST_LANE_OPENAI = "openai/gpt-5.4-mini";

// After the agent's own engine. OpenAI comes last, so its key is spent only when the others are
// missing, refused or out of credit.
export const LLM_FALLBACK_ORDER = [
  "google/gemini-3-flash-preview",
  "anthropic/claude-sonnet-4-6",
  FAST_LANE_OPENAI,
];

// The chat's fast lane: the org's OpenAI key first (the model the site chat and onboarding run
// on), then its OpenRouter brain, then Gemini. A model with no key, or whose call fails before it
// shows text, gives way to the next. The lane sends text only, so its models need not see.
export const FAST_LANE_LAST = LLM_FALLBACK_ORDER[0];
