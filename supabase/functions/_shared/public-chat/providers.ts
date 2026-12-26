// The models a public chat (site-chat, onboarding-chat) may use, in order: OpenAI first, then the
// platform's Anthropic and Google keys as a backup, so a chat with a lead or a business owner does
// not stop when one provider is out of credit or down. Keys come from the platform env or the
// system org's "llm" integration (SYSTEM_AI_TENANT_ID), never from the visitor's org.
import {
  resolveOpenAIKey,
  SYSTEM_AI_TENANT_ID,
} from "../openai/resolve-key.ts";
import type { DbClient } from "../supabase-clients.ts";

/** One provider's OpenAI-compatible chat endpoint, key and model. */
export interface ChatProvider {
  name: "openai" | "anthropic" | "google";
  url: string;
  key: string;
  model: string;
  /** True when the endpoint enforces a JSON schema (response_format json_schema). */
  strictSchema: boolean;
}

export const BACKUP_MODELS = {
  anthropic: "claude-haiku-4-5",
  google: "gemini-2.5-flash",
} as const;

const KEY_TTL_MS = 5 * 60_000;
let cachedBackups: { at: number; keys: BackupKeys } | null = null;

type BackupKeys = { anthropic: string; google: string };

/** OpenAI with `openaiModel`, then each backup that has a key. Empty when no key is set at all. */
export async function publicChatProviders(
  db: DbClient,
  openaiModel: string,
): Promise<Array<ChatProvider>> {
  const [openaiKey, backups] = await Promise.all([
    resolveOpenAIKey(),
    backupKeys(db),
  ]);
  const providers: Array<ChatProvider> = [];
  if (openaiKey) {
    providers.push({
      name: "openai",
      url: "https://api.openai.com/v1/chat/completions",
      key: openaiKey,
      model: openaiModel,
      strictSchema: true,
    });
  }
  if (backups.anthropic) {
    providers.push({
      name: "anthropic",
      url: "https://api.anthropic.com/v1/chat/completions",
      key: backups.anthropic,
      model: BACKUP_MODELS.anthropic,
      strictSchema: false,
    });
  }
  if (backups.google) {
    providers.push({
      name: "google",
      url: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
      key: backups.google,
      model: BACKUP_MODELS.google,
      strictSchema: false,
    });
  }
  return providers;
}

/** The system org's Anthropic and Google keys, cached for a few minutes; empty on a failed read. */
async function backupKeys(db: DbClient): Promise<BackupKeys> {
  if (cachedBackups && Date.now() - cachedBackups.at < KEY_TTL_MS) {
    return cachedBackups.keys;
  }
  // tenant-scope: the platform's own system org, a fixed id, holds the shared backup keys.
  const { data, error } = await db
    .from("tenant_integrations")
    .select("settings")
    .eq("tenant_id", SYSTEM_AI_TENANT_ID)
    .eq("integration_type", "llm")
    .eq("is_active", true)
    .limit(1)
    .maybeSingle();
  if (error) {
    console.error(`[public-chat] backup key lookup failed: ${error.message}`);
    return { anthropic: "", google: "" };
  }
  const settings = (data?.settings ?? {}) as Record<string, unknown>;
  const keys = {
    anthropic: text(settings.anthropic_api_key),
    google:
      text(settings.google_api_key) || text(Deno.env.get("GEMINI_API_KEY")),
  };
  cachedBackups = { at: Date.now(), keys };
  return keys;
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}
