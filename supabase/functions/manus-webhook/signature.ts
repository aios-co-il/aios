/** Verify the gateway signature and its existing freshness window. */
export async function verifySignature(
  publicKeyPem: string,
  url: string,
  body: Uint8Array,
  signatureB64: string,
  timestamp: string,
): Promise<boolean> {
  try {
    // Check timestamp freshness (5 min window)
    const currentTime = Math.floor(Date.now() / 1000);
    const requestTime = parseInt(timestamp, 10);
    if (Math.abs(currentTime - requestTime) > 300) {
      console.error("Webhook timestamp outside acceptable range");
      return false;
    }

    // Compute body SHA256 hex
    const bodyBytes = new Uint8Array(body);
    const digest = await crypto.subtle.digest("SHA-256", bodyBytes);
    const bodyHash = Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");

    // Construct signature content
    const signatureContent = new TextEncoder().encode(
      `${timestamp}.${url}.${bodyHash}`,
    );

    // Hash the content
    const contentHash = await crypto.subtle.digest("SHA-256", signatureContent);

    // Import public key
    const pemBody = publicKeyPem
      .replace("-----BEGIN PUBLIC KEY-----", "")
      .replace("-----END PUBLIC KEY-----", "")
      .replace(/\s/g, "");
    const binaryDer = Uint8Array.from(atob(pemBody), (c) => c.charCodeAt(0));

    const key = await crypto.subtle.importKey(
      "spki",
      binaryDer,
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
      false,
      ["verify"],
    );

    // Decode signature
    const signature = Uint8Array.from(atob(signatureB64), (c) =>
      c.charCodeAt(0),
    );

    // Verify
    return await crypto.subtle.verify(
      "RSASSA-PKCS1-v1_5",
      key,
      signature,
      contentHash,
    );
  } catch (err) {
    console.error("Signature verification error:", err);
    return false;
  }
}
