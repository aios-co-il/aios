import { PROVIDERS, type ProviderKey } from "./providers";

/** Long, without spaces, and without the `sk-` start that belongs to OpenAI and Anthropic. */
const OTHER_KEY = /^(?!sk-)\S{20,}$/;

const KEY_SHAPE: Partial<Record<ProviderKey, RegExp>> = {
  openai_api_key: /^sk-(?!ant-)\S{17,}$/,
  anthropic_api_key: /^sk-ant-\S{13,}$/,
};

/** Whether the value can be a key of this provider, going by its start and length. */
export function looksLikeKey(key: ProviderKey, value: unknown) {
  return typeof value === "string" && (KEY_SHAPE[key] ?? OTHER_KEY).test(value);
}

/** The saved settings without the values that can't be a key, so the whole screen sees them as missing. */
export function withoutBrokenKeys(saved: unknown): Record<string, string> {
  const settings = (saved ?? {}) as Record<string, string>;
  const broken = new Set<string>(
    PROVIDERS.map(({ key }) => key).filter(
      (key) => !looksLikeKey(key, settings[key]),
    ),
  );
  return Object.fromEntries(
    Object.entries(settings).filter(([name]) => !broken.has(name)),
  );
}

/**
 * The keys that were typed in the form: an empty input keeps the saved key. Throws, so nothing
 * is saved, when a value can't be a key of its provider (such as one the browser filled in).
 */
export function typedKeys(form: Record<ProviderKey, string>) {
  const typed: Partial<Record<ProviderKey, string>> = {};
  for (const { key, name } of PROVIDERS) {
    const value = form[key].trim();
    if (!value) {
      continue;
    }
    if (!looksLikeKey(key, value)) {
      throw new Error(
        `הערך בשדה ${name} לא נראה כמו מפתח של הספק הזה, ולכן לא נשמר כלום. כדאי למחוק אותו ולהדביק את המפתח מחדש.`,
      );
    }
    typed[key] = value;
  }
  return typed;
}
