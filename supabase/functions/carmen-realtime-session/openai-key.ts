// Mirrors resolveOpenAIKey in _shared/ai.ts (kept local so this function stays
// single-file deployable): AIOS's own OPENAI_API_KEY secret, else the `llm` key of
// AIOS's system org alone (AIOS_SYSTEM_TENANT_ID), never another organization's key.
const SYSTEM_AI_TENANT_ID =
  Deno.env.get("AIOS_SYSTEM_TENANT_ID")?.trim() ||
  "2dcdaac6-41bf-42cc-86bf-9a0b4b2e6019";

export async function resolveOpenAIKey(): Promise<string | null> {
  const envKey = Deno.env.get("OPENAI_API_KEY")?.trim();
  if (envKey) {
    return envKey;
  }
  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceKey) {
    return null;
  }
  try {
    const r = await fetch(
      `${url}/rest/v1/tenant_integrations?tenant_id=eq.${SYSTEM_AI_TENANT_ID}&integration_type=eq.llm&is_active=eq.true&select=settings`,
      {
        headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` },
      },
    );
    if (!r.ok) {
      console.error("[realtime] system org OpenAI key lookup failed", r.status);
      return null;
    }
    const rows = await r.json();
    const key = Array.isArray(rows)
      ? rows
          .map((row) => row?.settings?.openai_api_key)
          .find((k) => typeof k === "string" && k.trim())
      : null;
    return key ? key.trim() : null;
  } catch (e) {
    console.error("[realtime] system org OpenAI key lookup error", e);
    return null;
  }
}
