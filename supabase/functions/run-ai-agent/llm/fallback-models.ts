// The chat's fast lane: the org's OpenAI key first (the model the site chat and onboarding run
// on), then its OpenRouter brain, then Gemini. A model with no key, or whose call fails before it
// shows text, gives way to the next. The lane sends text only, so its models need not see.
export const FAST_LANE_OPENAI = "openai/gpt-5.4-mini";

/**
 * What Carmen's own engine tries after the agent's model. OpenAI stands before Anthropic: an
 * org with no OpenRouter brain and no Gemini credit would otherwise depend on Anthropic alone.
 */
export const LLM_FALLBACK_ORDER = [
  "google/gemini-3-flash-preview",
  FAST_LANE_OPENAI,
  "anthropic/claude-sonnet-4-6",
];

export const FAST_LANE_LAST = LLM_FALLBACK_ORDER[0];
