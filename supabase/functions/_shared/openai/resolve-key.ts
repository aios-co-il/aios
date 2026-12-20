// AIOS's OpenAI key: the OPENAI_API_KEY edge-function secret, else the `llm` integration of
// AIOS's own system org alone. Another org's integration key is never borrowed.
const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY");
const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

/**
 * AIOS's own system org: the only org whose `llm` integration key may stand in for the
 * OPENAI_API_KEY secret. Override with the AIOS_SYSTEM_TENANT_ID secret.
 */
export const SYSTEM_AI_TENANT_ID =
  Deno.env.get("AIOS_SYSTEM_TENANT_ID")?.trim() ||
  "2dcdaac6-41bf-42cc-86bf-9a0b4b2e6019";

// Cached system-org key: `undefined` = uncached, `null` = confirmed absent, string = key.
// A transient DB/network error leaves it `undefined` so the next call retries.
let _systemOrgKey: string | null | undefined = undefined;

/**
 * The OpenAI API key: the OPENAI_API_KEY secret, else the system org's own `llm` integration
 * key, else null (logged once per process). Never another org's key.
 */
export async function resolveOpenAIKey(): Promise<string | null> {
  if (OPENAI_API_KEY?.trim()) {
    return OPENAI_API_KEY.trim();
  }
  const systemKey = await systemOrgKey();
  if (!systemKey) {
    warnNoKey();
  }
  return systemKey;
}

async function systemOrgKey(): Promise<string | null> {
  if (_systemOrgKey !== undefined) {
    return _systemOrgKey;
  }
  if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
    return null;
  }
  try {
    const r = await fetch(
      `${SUPABASE_URL}/rest/v1/tenant_integrations?tenant_id=eq.${SYSTEM_AI_TENANT_ID}&integration_type=eq.llm&is_active=eq.true&select=settings`,
      {
        headers: {
          apikey: SERVICE_ROLE_KEY,
          Authorization: `Bearer ${SERVICE_ROLE_KEY}`,
        },
      },
    );
    if (!r.ok) {
      console.error("[ai] system org OpenAI key lookup failed", {
        status: r.status,
      });
      return null;
    }
    const rows = await r.json();
    const key = Array.isArray(rows)
      ? rows
          .map((row) => row?.settings?.openai_api_key)
          .find((k) => typeof k === "string" && k.trim())
      : null;
    _systemOrgKey = key ? key.trim() : null;
    return _systemOrgKey;
  } catch (e) {
    console.error("[ai] system org OpenAI key lookup error", e);
    return null;
  }
}

let _warnedNoKey = false;
function warnNoKey(): void {
  if (!_warnedNoKey) {
    _warnedNoKey = true;
    console.error(
      "[ai] no OpenAI key: OPENAI_API_KEY is not set and the system org has none; AI calls are skipped (no other org's key is borrowed)",
    );
  }
}
