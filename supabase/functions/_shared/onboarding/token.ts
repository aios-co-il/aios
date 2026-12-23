// Onboarding link tokens: 64 hex characters handed to the client once; only their SHA-256 is
// stored (onboarding_links.token_hash), so a database read never reveals a working link.

const TOKEN = /^[0-9a-f]{64}$/;

/** A new random link token (two UUIDs without dashes: 244 random bits). */
export function newToken(): string {
  return (
    crypto.randomUUID().replaceAll("-", "") +
    crypto.randomUUID().replaceAll("-", "")
  );
}

/** True for a string shaped like a link token. */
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
