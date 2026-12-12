import type { AiModel, ConnectedProviders } from "@/hooks/useAiModels";
import { legacyModelId } from "../../../../supabase/functions/_shared/models.ts";

export const FAMILY_LABEL: Record<string, string> = {
  google: "🔵 Google (Gemini)",
  openai: "🟢 OpenAI (GPT)",
  anthropic: "🟠 Anthropic (Claude)",
  manus: "🤖 Manus AI",
};

/** Models grouped by provider family, in catalog order. */
export function groupByFamily(models: Array<AiModel>) {
  return models.reduce<Record<string, Array<AiModel>>>((acc, m) => {
    (acc[m.family] ||= []).push(m);
    return acc;
  }, {});
}

/**
 * The catalog model an engine value names (alias or full id), and the value
 * the select shows; a retired engine such as gpt-5.5-pro shows the model it
 * now runs on.
 */
export function resolveBrainValue(
  value: string | null,
  allModels: Array<AiModel>,
) {
  const engine = (value && legacyModelId(value)) || value;
  const current = allModels.find((m) => m.alias === engine || m.id === engine);
  const selectedValue = current ? current.alias || current.id : value || "";
  return { current, selectedValue };
}

/** True when there is no current model or its provider has a key. */
export function isProviderConnected(
  current: AiModel | undefined,
  connected: ConnectedProviders | undefined,
) {
  return (
    !current ||
    (current.family === "google" && connected?.google) ||
    (current.family === "openai" && connected?.openai) ||
    (current.family === "anthropic" && connected?.anthropic) ||
    (current.family === "manus" && connected?.manus)
  );
}
