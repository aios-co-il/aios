import type { DbClient } from "../../_shared/supabase-clients.ts";
import { llmEndpoint } from "../../_shared/llm-endpoint.ts";
import {
  type KeySettings,
  orgKeySettings,
  savedKey,
} from "../../_shared/org-keys/key-settings.ts";
import type { LLMProvider } from "./contracts.ts";

export type KeyedModel = { url: string; key: string; model: string };

/** The keys an org's models run on, by its choice (org-keys/key-source.ts). */
export async function loadLLMKeys(supabase: DbClient, tenantId: string) {
  try {
    return await orgKeySettings(supabase, tenantId);
  } catch {
    // The database's own words may hold private details.
    console.error("[AGENT] LLM key lookup failed");
    throw new Error("LLM key lookup failed");
  }
}

/** Resolve the key the tenant runs on for the selected provider endpoint. */
export async function resolveLLMTarget(
  supabase: DbClient,
  tenantId: string,
  model: string,
): Promise<KeyedModel> {
  const { settings } = await loadLLMKeys(supabase, tenantId);
  return keyedModel(settings, model);
}

/** The model with its provider's key; throws when that key is missing. */
export function keyedModel(settings: KeySettings, model: string): KeyedModel {
  const endpoint = llmEndpoint(model);
  const key = savedKey(settings, endpoint.keyField);
  if (!key) {
    throw new Error(MISSING_KEY_TEXT[endpoint.provider]);
  }
  return { url: endpoint.url, key, model: endpoint.model };
}

const MISSING_KEY_TEXT: Record<LLMProvider, string> = {
  google: "Google (Gemini) API key חסר באינטגרציית מודלי AI",
  anthropic: "Anthropic (Claude) API key חסר באינטגרציית מודלי AI",
  openai: "OpenAI (GPT) API key חסר באינטגרציית מודלי AI",
};
