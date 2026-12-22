/** Reads a remembered card setting from this browser, or null when absent or malformed. */
export function readStoredJson<T>(
  key: string,
  isValid: (value: unknown) => value is T,
): T | null {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) || "null");
    return isValid(value) ? value : null;
  } catch {
    // Private mode or a hand-edited value: fall back to the default.
    return null;
  }
}

/** Remembers a card setting in this browser; storage errors only lose the memory. */
export function writeStoredJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage full or blocked: the card still works, it just forgets.
  }
}
