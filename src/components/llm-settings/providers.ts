// LLM providers the user can connect their own API keys for.
export const PROVIDERS = [
  {
    key: "openai_api_key",
    name: "OpenAI (GPT)",
    placeholder: "sk-...",
    help: "platform.openai.com/api-keys",
    helpUrl: "https://platform.openai.com/api-keys",
    color: "from-emerald-500 to-teal-600",
  },
  {
    key: "anthropic_api_key",
    name: "Anthropic (Claude)",
    placeholder: "sk-ant-...",
    help: "console.anthropic.com",
    helpUrl: "https://console.anthropic.com/settings/keys",
    color: "from-orange-500 to-amber-600",
  },
  {
    key: "google_api_key",
    name: "Google (Gemini)",
    placeholder: "AIza...",
    help: "aistudio.google.com/app/apikey",
    helpUrl: "https://aistudio.google.com/app/apikey",
    color: "from-blue-500 to-indigo-600",
  },
  {
    key: "elevenlabs_api_key",
    name: "ElevenLabs (סצנות וסאונד)",
    placeholder: "xi-...",
    help: "elevenlabs.io/app/settings/api-keys",
    helpUrl: "https://elevenlabs.io/app/settings/api-keys",
    color: "from-zinc-700 to-zinc-900",
  },
  {
    key: "higgsfield_api_key_id",
    name: "Higgsfield — מזהה מפתח",
    placeholder: "key id",
    help: "docs.higgsfield.ai",
    helpUrl: "https://docs.higgsfield.ai/docs",
    color: "from-fuchsia-500 to-pink-600",
  },
  {
    key: "higgsfield_api_key_secret",
    name: "Higgsfield — סוד המפתח",
    placeholder: "key secret",
    help: "docs.higgsfield.ai",
    helpUrl: "https://docs.higgsfield.ai/docs",
    color: "from-fuchsia-500 to-pink-600",
  },
  {
    key: "kling_access_key",
    name: "Kling — Access Key",
    placeholder: "access key",
    help: "app.klingai.com/global/dev",
    helpUrl: "https://app.klingai.com/global/dev/api-key",
    color: "from-sky-500 to-cyan-600",
  },
  {
    key: "kling_secret_key",
    name: "Kling — Secret Key",
    placeholder: "secret key",
    help: "app.klingai.com/global/dev",
    helpUrl: "https://app.klingai.com/global/dev/api-key",
    color: "from-sky-500 to-cyan-600",
  },
] as const;

/** One empty input per provider: an empty input keeps the saved key. */
export function emptyKeyForm(): Record<ProviderKey, string> {
  return Object.fromEntries(
    PROVIDERS.map((provider) => [provider.key, ""]),
  ) as Record<ProviderKey, string>;
}

export type ProviderKey = (typeof PROVIDERS)[number]["key"];
