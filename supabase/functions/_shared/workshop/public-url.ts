/**
 * Which addresses Carmen may fetch on a user's behalf. Plain TypeScript, no Deno APIs: only public
 * http(s) hosts on the default ports, never a private, loopback, link-local or metadata address.
 * The pinned fetch in ../public-fetch.ts resolves the host itself and checks every address here.
 */
/** Whether the hostname names a local or metadata host (localhost, *.local, *.internal, *.lan). */
export function isBlockedHostname(hostname: string): boolean {
  const host = hostname
    .replace(/^\[|\]$/g, "")
    .toLowerCase()
    .replace(/\.$/, "");
  if (!host) {
    return true;
  }
  return (
    host === "localhost" ||
    host === "metadata" ||
    host === "metadata.google.internal" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host.endsWith(".lan")
  );
}

/** The text as a public http(s) URL on a default port without credentials, or null; a bare host gets https://. */
export function parsePublicHttpUrl(raw: string): URL | null {
  const trimmed = raw.trim();
  if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed) && !/^https?:/i.test(trimmed)) {
    return null;
  }
  let parsed: URL;
  try {
    parsed = new URL(
      /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`,
    );
  } catch {
    return null;
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return null;
  }
  if (parsed.username || parsed.password) {
    return null;
  }
  if (parsed.port && parsed.port !== "80" && parsed.port !== "443") {
    return null;
  }
  if (isBlockedHostname(parsed.hostname)) {
    return null;
  }
  return parsed;
}
