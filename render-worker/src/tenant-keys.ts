import { rowsOf } from "./jobs/rows.ts";
import type { ProviderKeys } from "./providers/types.ts";
import type { SupabaseRest } from "./supabaseRest.ts";

/** Env keys first, then the tenant's LLM integration (the same place the Edge Functions read). */
export async function resolveKeys(db: SupabaseRest, tenantId: string) {
  let openaiKey = process.env.OPENAI_API_KEY || null;
  if (!openaiKey) {
    const rows = rowsOf<IntegrationRow>(
      await db.select(
        "tenant_integrations",
        `tenant_id=eq.${tenantId}&integration_type=eq.llm&is_active=eq.true&select=settings&order=updated_at.desc&limit=1`,
      ),
    );
    openaiKey = rows[0]?.settings?.openai_api_key || null;
  }
  if (!openaiKey) {
    throw new Error(
      "No OpenAI key: set OPENAI_API_KEY or the tenant LLM integration",
    );
  }
  const media = await resolveMediaKeys(db, tenantId);
  return { openaiKey, elevenLabsKey: media.elevenLabsKey };
}

/**
 * Keys for scene and sound engines. The tenant's own key wins, so each tenant pays for its
 * own generations; the env key is only a fallback for the agency's own workspace.
 */
export async function resolveMediaKeys(
  db: SupabaseRest,
  tenantId: string,
): Promise<ProviderKeys> {
  const rows = rowsOf<IntegrationRow>(
    await db.select(
      "tenant_integrations",
      `tenant_id=eq.${tenantId}&integration_type=eq.llm&is_active=eq.true&select=settings&order=updated_at.desc&limit=1`,
    ),
  );
  const settings: LlmSettings = rows[0]?.settings ?? {};
  return {
    elevenLabsKey:
      settings.elevenlabs_api_key || process.env.ELEVENLABS_API_KEY || null,
    googleKey:
      settings.google_api_key ||
      process.env.GEMINI_API_KEY ||
      process.env.GOOGLE_API_KEY ||
      null,
    higgsfieldKeyId:
      settings.higgsfield_api_key_id || process.env.HF_API_KEY_ID || null,
    higgsfieldKeySecret:
      settings.higgsfield_api_key_secret ||
      process.env.HF_API_KEY_SECRET ||
      null,
    klingAccessKey:
      settings.kling_access_key || process.env.KLING_ACCESS_KEY || null,
    klingSecretKey:
      settings.kling_secret_key || process.env.KLING_SECRET_KEY || null,
  };
}

/**
 * The tenant's OpenRouter key: the first OpenRouter brain connected in Carmen
 * settings (מוחות, חיבורים ומפתחות AI), read from Vault. No env fallback, so
 * every tenant pays for its own generations.
 */
export async function openRouterKey(
  db: SupabaseRest,
  tenantId: string,
): Promise<string | null> {
  const rows = rowsOf<{ id?: string }>(
    await db.select(
      "carmen_brain_connections",
      `tenant_id=eq.${tenantId}&kind=eq.chat_model&provider_preset=eq.openrouter&key_last4=not.is.null&select=id&order=created_at.asc&limit=1`,
    ),
  );
  const id = rows[0]?.id;
  if (!id) {
    return null;
  }
  const secret = await db.rpc("carmen_brain_secret_get", {
    p_connection_id: id,
  });
  return typeof secret === "string" && secret ? secret : null;
}

/** A tenant_integrations row of the LLM integration: the tenant's own provider keys. */
interface IntegrationRow {
  settings?: LlmSettings | null;
}

/** The provider keys a tenant saves in its LLM integration settings. */
interface LlmSettings {
  openai_api_key?: string | null;
  elevenlabs_api_key?: string | null;
  google_api_key?: string | null;
  higgsfield_api_key_id?: string | null;
  higgsfield_api_key_secret?: string | null;
  kling_access_key?: string | null;
  kling_secret_key?: string | null;
}
