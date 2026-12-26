import { describe, expect, it } from "vitest";
import { START_TOKEN_KEY, saveStartToken, savedStartToken } from "./startToken";

function memory() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
  };
}

describe("start page saved link", () => {
  it("reuses a link opened in the last week", () => {
    const store = memory();
    saveStartToken(store, "abcdefghijklmnopqrstuv", 1_000);
    expect(savedStartToken(store, 1_000 + 60_000)).toBe(
      "abcdefghijklmnopqrstuv",
    );
  });

  it("opens a new one after a week, or when the saved value is bad", () => {
    const store = memory();
    saveStartToken(store, "abcdefghijklmnopqrstuv", 0);
    expect(savedStartToken(store, 8 * 24 * 60 * 60 * 1000)).toBeNull();
    store.setItem(START_TOKEN_KEY, "not json");
    expect(savedStartToken(store)).toBeNull();
    store.setItem(START_TOKEN_KEY, JSON.stringify({ token: "../x", at: 0 }));
    expect(savedStartToken(store, 1)).toBeNull();
  });
});
