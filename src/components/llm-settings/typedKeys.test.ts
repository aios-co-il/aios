import { describe, expect, it } from "vitest";
import { emptyKeyForm, type ProviderKey } from "./providers";
import { looksLikeKey, typedKeys, withoutBrokenKeys } from "./typedKeys";

const LONG = "a1".repeat(20);

describe("looksLikeKey", () => {
  it.each<[ProviderKey, string]>([
    ["openai_api_key", `sk-${LONG}`],
    ["openai_api_key", `sk-proj-${LONG}`],
    ["anthropic_api_key", `sk-ant-api03-${LONG}`],
    ["google_api_key", `AIza${LONG}`],
    ["google_api_key", `AQ.${LONG}`],
    ["elevenlabs_api_key", `sk_${LONG}`],
    ["elevenlabs_api_key", LONG],
    ["higgsfield_api_key_id", crypto.randomUUID()],
    ["kling_access_key", LONG],
  ])("accepts a %s", (key, value) => {
    expect(looksLikeKey(key, value)).toBe(true);
  });

  it.each<[ProviderKey, unknown]>([
    ["openai_api_key", "filled-in1"],
    ["openai_api_key", `sk-ant-${LONG}`],
    ["openai_api_key", `sk_${LONG}`],
    ["anthropic_api_key", `sk-${LONG}`],
    ["elevenlabs_api_key", `sk-${LONG}`],
    ["google_api_key", "two words that are long"],
    ["kling_secret_key", undefined],
  ])("refuses a %s of %s", (key, value) => {
    expect(looksLikeKey(key, value)).toBe(false);
  });
});

describe("typedKeys", () => {
  it("leaves empty fields out, so they keep the saved key", () => {
    expect(typedKeys(emptyKeyForm())).toEqual({});
  });
});

describe("withoutBrokenKeys", () => {
  it("drops only provider values that can't be a key", () => {
    const kept = { elevenlabs_api_key: `sk_${LONG}`, speech_keys: "org" };
    expect(
      withoutBrokenKeys({ ...kept, openai_api_key: "filled-in1" }),
    ).toEqual(kept);
    expect(withoutBrokenKeys(undefined)).toEqual({});
  });
});
