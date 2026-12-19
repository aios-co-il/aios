/** Verify the provider signature before accepting delivery events. */
export async function verifySvix(
  secret: string,
  id: string,
  ts: string,
  body: string,
  sigHeader: string,
): Promise<boolean> {
  try {
    const key = secret.startsWith("whsec_") ? secret.slice(6) : secret;
    const keyBytes = Uint8Array.from(atob(key), (c) => c.charCodeAt(0));
    const cryptoKey = await crypto.subtle.importKey(
      "raw",
      keyBytes,
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"],
    );
    const sig = await crypto.subtle.sign(
      "HMAC",
      cryptoKey,
      new TextEncoder().encode(`${id}.${ts}.${body}`),
    );
    const expected = btoa(String.fromCharCode(...new Uint8Array(sig)));
    // Header is space-separated list of "v1,<base64sig>"
    return sigHeader
      .split(" ")
      .some((p) => (p.includes(",") ? p.split(",")[1] : p) === expected);
  } catch {
    return false;
  }
}
