/** The AI keys an org runs on, by its choice in `org_ai_keys` (key-source.ts). Server side only. */
import { systemGeminiKey } from "../ai-chain/system-keys.ts";
import { isRecord } from "../is-record.ts";
import {
  resolveOpenAIKey,
  SYSTEM_AI_TENANT_ID,
} from "../openai/resolve-key.ts";
import type { DbClient } from "../supabase-clients.ts";
import { type KeySource, orgKeySource } from "./key-source.ts";

type Db = Pick<DbClient, "from">;

/** Fields of an `llm` integration ("openai_api_key", "elevenlabs_api_key", …). */
export type KeySettings = Record<string, unknown>;

/** AIOS's billing keys open its own account reports, so no org ever gets them. */
const BILLING_FIELDS = [
  "openai_admin_api_key",
  "openai_admin_key",
  "openai_organization_admin_key",
];

/** The org's choice and the keys that follow from it: AIOS's for "aios", else the org's own row. */
export async function orgKeySettings(
  db: Db,
  tenantId: string,
): Promise<{ source: KeySource | null; settings: KeySettings }> {
  const source = await orgKeySource(db, tenantId);
  const settings =
    source === "aios"
      ? await aiosKeySettings(db)
      : await ownSavedSettings(db, tenantId);
  return { source, settings };
}

/** The org's own keys when it runs on them, or null when AIOS's are used. */
export async function ownKeySettings(
  db: Db,
  tenantId: string,
): Promise<KeySettings | null> {
  return (await orgKeySource(db, tenantId)) === "org"
    ? await ownSavedSettings(db, tenantId)
    : null;
}

/** The OpenAI key for an org's own work: its own (null when missing) if it chose so, else AIOS's. */
export async function payingOpenAiKey(
  db: Db,
  tenantId: string,
): Promise<string | null> {
  const own = await ownKeySettings(db, tenantId);
  return own ? savedKey(own, "openai_api_key") : await resolveOpenAIKey();
}

/** A saved key, or null when it is missing or empty. */
export function savedKey(settings: KeySettings, field: string): string | null {
  const value = settings[field];
  return typeof value === "string" ? value.trim() || null : null;
}

/** AIOS's keys: the environment's secrets first, then those saved in its system org. */
async function aiosKeySettings(db: Db): Promise<KeySettings> {
  const [saved, openai, google] = await Promise.all([
    ownSavedSettings(db, SYSTEM_AI_TENANT_ID),
    resolveOpenAIKey(),
    systemGeminiKey(),
  ]);
  const settings: KeySettings = {
    ...saved,
    openai_api_key: openai,
    google_api_key: google,
    elevenlabs_api_key:
      Deno.env.get("ELEVENLABS_API_KEY")?.trim() || saved.elevenlabs_api_key,
  };
  for (const field of BILLING_FIELDS) {
    delete settings[field];
  }
  return settings;
}

/**
 * The settings of the org's active `llm` integration, whichever keys it runs on; empty without one.
 * Throws on a failed read.
 */
export async function ownSavedSettings(
  db: Db,
  tenantId: string,
): Promise<KeySettings> {
  const { data, error } = await db
    .from("tenant_integrations")
    .select("settings")
    .eq("tenant_id", tenantId)
    .eq("integration_type", "llm")
    .eq("is_active", true)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) {
    throw new Error(`llm keys read failed: ${error.message}`);
  }
  return isRecord(data?.settings) ? data.settings : {};
}
