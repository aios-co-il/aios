// Onboarding link tokens are handed to the client once; only their SHA-256 is stored
// (onboarding_links.token_hash), so a database read never reveals a working link. New tokens are
// 22 base64url characters (128 random bits, too many to guess); links sent before them carry 64
// hex characters and keep working.

const TOKEN = /^(?:[A-Za-z0-9_-]{22}|[0-9a-f]{64})$/;

/** A new random link token: 16 random bytes as base64url, 22 characters. */
export function newToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
}

/** True for a string shaped like a link token, new or old. */
export function isToken(value: unknown): value is string {
  return typeof value === "string" && TOKEN.test(value);
}

/** The lowercase hex SHA-256 of `text`. */
export async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(text),
  );
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}
