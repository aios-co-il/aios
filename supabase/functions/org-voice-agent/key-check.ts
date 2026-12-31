/** Whether the keys an org saved work, asked of the providers themselves. */
import { elevenLabsApi, ElevenLabsError } from "./eleven-api.ts";

/** not_a_key: the saved value has no key's shape, so it is never sent anywhere. */
export type KeyState =
  "ok" | "missing" | "not_a_key" | "refused" | "no_credit" | "no_answer";

/** The ElevenLabs plan and its credits this month. */
export type AccountPlan = { tier: string; used: number; limit: number };

const OPENAI_KEY = /^sk-(?!ant-)\S{17,}$/;
const ELEVENLABS_KEY = /^(?!sk-)[\w-]{20,}$/;
const TIMEOUT_MS = 10_000;

/** Embeds one word: unlike listing models, OpenAI refuses it when the account has no credit. */
export async function openAiKeyState(
  key: string | null,
  fetcher: typeof fetch,
): Promise<KeyState> {
  if (!key) {
    return "missing";
  }
  if (!OPENAI_KEY.test(key)) {
    return "not_a_key";
  }
  try {
    const response = await fetcher("https://api.openai.com/v1/embeddings", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ model: "text-embedding-3-small", input: "ok" }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (response.status === 429) {
      const answer = await response.text();
      return answer.includes("insufficient_quota") ? "no_credit" : "no_answer";
    }
    await response.body?.cancel();
    return stateOf(response.ok, response.status);
  } catch (e) {
    console.warn("[org-voice-agent] openai check", (e as Error).name);
    return "no_answer";
  }
}

export async function elevenLabsPlan(
  key: string | null,
  fetcher: typeof fetch,
): Promise<{ state: KeyState; plan: AccountPlan | null }> {
  if (!key) {
    return { state: "missing", plan: null };
  }
  if (!ELEVENLABS_KEY.test(key)) {
    return { state: "not_a_key", plan: null };
  }
  try {
    const account = await elevenLabsApi(key, fetcher)(
      "GET",
      "/v1/user/subscription",
    );
    const plan = {
      tier: String(account.tier ?? ""),
      used: Number(account.character_count) || 0,
      limit: Number(account.character_limit) || 0,
    };
    return { state: "ok", plan };
  } catch (e) {
    if (!(e instanceof ElevenLabsError)) {
      throw e;
    }
    console.warn(`[org-voice-agent] ${e.message}`);
    return { state: stateOf(false, e.status), plan: null };
  }
}

/** 401 and 403 are the key's fault; anything else says nothing about it. */
function stateOf(ok: boolean, status: number | null): KeyState {
  if (ok) {
    return "ok";
  }
  return status === 401 || status === 403 ? "refused" : "no_answer";
}
