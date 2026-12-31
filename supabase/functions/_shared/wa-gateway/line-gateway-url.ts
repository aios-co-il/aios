/** The Manus-hosted WhatsApp gateway that every Manus line used before lines picked their own. */
export const MANUS_GATEWAY_URL = "https://whatsappgw-pzpyrrww.manus.space";

/** AIOS ETA gateway on Vercel; always trusted like the Manus host (not only via env). */
export const AIOS_ETA_GATEWAY_HOST = "wa-gateway-eta.vercel.app";

/** The same gateway's public address, which people see in scan links. */
export const AIOS_GATEWAY_HOST = "wa.aios.co.il";

export type LineGatewayContext = {
  integrationId?: string;
};

/** Typed refusal when a line names gateway_url that cannot be used (never fall back to Manus). */
export class LineGatewayRefusedError extends Error {
  readonly code = "line_gateway_refused" as const;

  constructor(
    message: string,
    readonly detail: {
      reason: "host_not_allowed" | "invalid_url";
      host: string | null;
      integrationId: string | null;
    },
  ) {
    super(message);
    this.name = "LineGatewayRefusedError";
  }
}

export function isLineGatewayRefusedError(
  error: unknown,
): error is LineGatewayRefusedError {
  return error instanceof LineGatewayRefusedError;
}

/** JSON body for edge functions that refuse a send before calling the gateway. */
export function lineGatewayRefusedBody(
  error: LineGatewayRefusedError,
): Record<string, unknown> {
  return {
    error: error.code,
    reason: error.detail.reason,
    host: error.detail.host,
    integrationId: error.detail.integrationId,
  };
}

/**
 * Hosts a line may name in `settings.gateway_url`, from the `WA_GATEWAY_ALLOWED_HOSTS` secret
 * (comma separated host names). The Manus host and the AIOS gateway's two hosts are always allowed; an unlisted
 * host is refused so a settings row cannot point the line's API key at an arbitrary server.
 */
export function allowedGatewayHosts(
  allowList: string | undefined = Deno.env.get("WA_GATEWAY_ALLOWED_HOSTS"),
): Set<string> {
  const hosts = new Set<string>([
    new URL(MANUS_GATEWAY_URL).hostname,
    AIOS_ETA_GATEWAY_HOST,
    AIOS_GATEWAY_HOST,
  ]);
  for (const host of (allowList ?? "").split(",")) {
    const trimmed = host.trim().toLowerCase();
    if (trimmed) {
      hosts.add(trimmed);
    }
  }
  return hosts;
}

function refuseGateway(
  reason: "host_not_allowed" | "invalid_url",
  host: string | null,
  context?: LineGatewayContext,
): never {
  const integrationId = context?.integrationId ?? null;
  console.error("[wa-gateway] line gateway_url refused", {
    reason,
    host,
    integrationId,
  });
  const label =
    reason === "invalid_url"
      ? "gateway_url is not a valid https URL"
      : `gateway_url host "${host ?? "?"}" is not allowed`;
  throw new LineGatewayRefusedError(`line_gateway_refused: ${label}`, {
    reason,
    host,
    integrationId,
  });
}

/** Base URL of the gateway a line sends and reads through, never with a trailing slash. */
export function lineGatewayUrl(
  settings: unknown,
  allowList: string | undefined = Deno.env.get("WA_GATEWAY_ALLOWED_HOSTS"),
  context?: LineGatewayContext,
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
    refuseGateway("invalid_url", null, context);
  }

  const host = url.hostname.toLowerCase();
  const allowed =
    url.protocol === "https:" &&
    url.port === "" &&
    url.username === "" &&
    url.password === "" &&
    allowedGatewayHosts(allowList).has(host);
  if (!allowed) {
    refuseGateway(
      url.protocol !== "https:" ||
        url.port !== "" ||
        url.username !== "" ||
        url.password !== ""
        ? "invalid_url"
        : "host_not_allowed",
      host,
      context,
    );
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
  context?: LineGatewayContext,
): { base: string; own: boolean } {
  const url = lineGatewayUrl(settings, undefined, context);
  const own = url !== MANUS_GATEWAY_URL;
  return { base: own ? url : manusBase, own };
}

/** HTTP 400 for a refused line gateway_url (shared CORS headers from the caller). */
export function gatewayRefusedResponse(
  error: LineGatewayRefusedError,
  corsHeaders: Record<string, string>,
): Response {
  return new Response(JSON.stringify(lineGatewayRefusedBody(error)), {
    status: 400,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
