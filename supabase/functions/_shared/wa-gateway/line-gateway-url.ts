/** The Manus-hosted WhatsApp gateway that every Manus line used before lines picked their own. */
export const MANUS_GATEWAY_URL = "https://whatsappgw-pzpyrrww.manus.space";

/**
 * Hosts a line may name in `settings.gateway_url`, from the `WA_GATEWAY_ALLOWED_HOSTS` secret
 * (comma separated host names). The Manus host is always allowed; an unlisted host is refused
 * so a settings row cannot point the line's API key at an arbitrary server.
 */
export function allowedGatewayHosts(
  allowList: string | undefined = Deno.env.get("WA_GATEWAY_ALLOWED_HOSTS"),
): Set<string> {
  const hosts = new Set<string>([new URL(MANUS_GATEWAY_URL).hostname]);
  for (const host of (allowList ?? "").split(",")) {
    const trimmed = host.trim().toLowerCase();
    if (trimmed) {
      hosts.add(trimmed);
    }
  }
  return hosts;
}

/** Base URL of the gateway a line sends and reads through, never with a trailing slash. */
export function lineGatewayUrl(
  settings: unknown,
  allowList: string | undefined = Deno.env.get("WA_GATEWAY_ALLOWED_HOSTS"),
): string {
  const raw =
    settings && typeof settings === "object"
      ? (settings as Record<string, unknown>).gateway_url
      : null;
  if (typeof raw !== "string" || raw.trim() === "") {
    return MANUS_GATEWAY_URL;
  }

  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    console.error("[wa-gateway] gateway_url is not a URL; using the default");
    return MANUS_GATEWAY_URL;
  }

  const allowed =
    url.protocol === "https:" &&
    url.port === "" &&
    url.username === "" &&
    url.password === "" &&
    allowedGatewayHosts(allowList).has(url.hostname.toLowerCase());
  if (!allowed) {
    console.error(
      `[wa-gateway] gateway_url host "${url.hostname}" is not allowed; using the default`,
    );
    return MANUS_GATEWAY_URL;
  }

  return url.origin;
}

/**
 * Where a line's calls go: `base` is its own `settings.gateway_url` when that names an allowed
 * host, else `manusBase` (the Manus gateway, which the `MANUS_GATEWAY_URL` secret may override).
 * `own` is compared with the Manus constant, not with `manusBase`: that secret may name the AIOS
 * gateway too, and its lines must still skip the Manus admin API.
 */
export function lineRoute(
  settings: unknown,
  manusBase: string,
): { base: string; own: boolean } {
  const url = lineGatewayUrl(settings);
  const own = url !== MANUS_GATEWAY_URL;
  return { base: own ? url : manusBase, own };
}
