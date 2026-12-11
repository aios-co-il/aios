/** Decode a base64 or data-URL PNG into bytes. */
export function decodeImageBytes(imageBase64: string): Uint8Array {
  const trimmed = imageBase64
    .replace(/^data:image\/\w+;base64,/, "")
    .replace(/\s/g, "");
  const bin = atob(trimmed);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

/** The deterministic nonce that authorises replacing one variation's image. */
export async function replaceNonce(
  variationId: string,
  itemId: string,
): Promise<string> {
  const hash = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(`${variationId}|${itemId}|creative-replace-v1`),
  );
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")
    .slice(0, 32);
}

/** Find a variation by exact id, or by a unique id prefix. */
export function resolveVariationRow(
  list: Array<Record<string, unknown>>,
  variationId: string,
): { row: Record<string, unknown>; resolvedId: string } | null {
  const exact = list.find((row) => String(row.id) === variationId);
  if (exact) {
    return { row: exact, resolvedId: String(exact.id) };
  }
  const prefixMatches = list.filter((row) =>
    String(row.id).startsWith(variationId),
  );
  if (prefixMatches.length === 1) {
    return { row: prefixMatches[0], resolvedId: String(prefixMatches[0].id) };
  }
  return null;
}
