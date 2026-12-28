/** Where the start page keeps the link it opened, so a reload or a second visit reuses it. */
export const START_TOKEN_KEY = "aios-onboarding-start";

/** A saved link older than this opens a new one (links last 30 days). */
const REUSE_MS = 7 * 24 * 60 * 60 * 1000;

type Saved = { token: string; at: number };

/** The token this browser opened recently, or null. */
export function savedStartToken(
  storage: Pick<Storage, "getItem">,
  now = Date.now(),
): string | null {
  try {
    const saved = JSON.parse(
      storage.getItem(START_TOKEN_KEY) ?? "null",
    ) as Saved | null;
    return saved &&
      typeof saved.token === "string" &&
      /^[A-Za-z0-9_-]{16,64}$/.test(saved.token) &&
      now - saved.at < REUSE_MS
      ? saved.token
      : null;
  } catch (error) {
    console.warn("[onboarding-start] unreadable saved link", error);
    return null;
  }
}

/** Remembers the token the start page just opened. */
export function saveStartToken(
  storage: Pick<Storage, "setItem">,
  token: string,
  now = Date.now(),
): void {
  try {
    storage.setItem(START_TOKEN_KEY, JSON.stringify({ token, at: now }));
  } catch (error) {
    console.warn("[onboarding-start] could not save the link", error);
  }
}
