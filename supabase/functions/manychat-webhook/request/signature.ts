// The optional HMAC check: with MANYCHAT_WEBHOOK_SECRET set, the
// x-manychat-signature header must be the body's HMAC-SHA256 hex.

/** Whether the request may be processed: true when no secret is set. */
export async function signatureAccepted(
  req: Request,
  bodyText: string,
): Promise<boolean> {
  const secret = Deno.env.get("MANYCHAT_WEBHOOK_SECRET");
  if (!secret) {
    return true;
  }
  const expected = await hmacHex(secret, bodyText);
  // Either raw hex or a sha256= prefix.
  const given = (req.headers.get("x-manychat-signature") ?? "").replace(
    /^sha256=/,
    "",
  );
  return sameText(given, expected);
}

/** The HMAC-SHA256 of `text` under `secret`, as lowercase hex. */
async function hmacHex(secret: string, text: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const mac = await crypto.subtle.sign("HMAC", key, enc.encode(text));
  return Array.from(new Uint8Array(mac))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** A constant-time comparison of two strings. */
function sameText(given: string, expected: string): boolean {
  if (given.length !== expected.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < expected.length; i++) {
    diff |= given.charCodeAt(i) ^ expected.charCodeAt(i);
  }
  return diff === 0;
}
