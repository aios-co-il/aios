// AIOS's own Gemini, OpenRouter and Claude keys, the providers that replace OpenAI for internal AI
// work. Like the OpenAI key, they come from an edge-function secret or from AIOS's own system
// org only; another org's key is never borrowed.
import { tenantOpenRouterKey } from "../creative/openrouterImage.ts";
import { SYSTEM_AI_TENANT_ID } from "../openai/resolve-key.ts";
import { serviceClient } from "../supabase-clients.ts";

// A replaced or revoked key is picked up within this time, without a restart.
const KEY_TTL_MS = 5 * 60_000;

type CachedKey = { key: string; at: number };
const cache = new Map<string, CachedKey>();

// A loader returns null when the lookup itself failed: that is not cached, so the next call
// retries at once instead of going without a key until the TTL ends.
async function cached(
  name: string,
  load: () => Promise<string | null>,
): Promise<string> {
  const hit = cache.get(name);
  if (hit && Date.now() - hit.at < KEY_TTL_MS) {
    return hit.key;
  }
  const loaded = await load();
  if (loaded === null) {
    return "";
  }
  const key = loaded.trim();
  cache.set(name, { key, at: Date.now() });
  return key;
}

/** The Gemini key: the GEMINI_API_KEY secret, else the system org's `llm` google_api_key. */
export function systemGeminiKey(): Promise<string> {
  const secret = Deno.env.get("GEMINI_API_KEY")?.trim();
  return secret ? Promise.resolve(secret) : systemLlmKey("google_api_key");
}

/** The Claude key: the system org's `llm` anthropic_api_key. */
export function systemAnthropicKey(): Promise<string> {
  return systemLlmKey("anthropic_api_key");
}

function systemLlmKey(
  field: "google_api_key" | "anthropic_api_key",
): Promise<string> {
  return cached(field, async () => {
    const { data, error } = await serviceClient()
      .from("tenant_integrations")
      .select("settings")
      .eq("tenant_id", SYSTEM_AI_TENANT_ID)
      .eq("integration_type", "llm")
      .eq("is_active", true)
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) {
      console.error(`[ai-chain] system org ${field} lookup failed`, error);
      return null;
    }
    const settings = data?.settings as Record<string, unknown> | null;
    const key = settings?.[field];
    return typeof key === "string" ? key : "";
  });
}

/** The OpenRouter key of the system org's OpenRouter brain, or "". */
export function systemOpenRouterKey(): Promise<string> {
  return cached("openrouter", async () => {
    try {
      // tenantOpenRouterKey answers "" both for no connection and for a failed read, so an
      // empty key is not cached either.
      const key = await tenantOpenRouterKey(
        serviceClient(),
        SYSTEM_AI_TENANT_ID,
      );
      return key || null;
    } catch (e) {
      console.error("[ai-chain] system org OpenRouter key lookup failed", e);
      return null;
    }
  });
}
