import {
  allowedGatewayHosts,
  defaultManusGatewayUrl,
  MANUS_GATEWAY_URL,
  type GatewayEnv,
  gatewayEnvFromDeno,
} from "./gateway-env.ts";

export { MANUS_GATEWAY_URL } from "./gateway-env.ts";

export type LineGatewaySource = "default" | "configured";

export type ResolvedLineGateway = {
  url: string;
  source: LineGatewaySource;
  hostname: string;
};

export type LineGatewayErrorCode =
  "gateway_url_invalid" | "gateway_url_host_not_allowed";

/** Thrown when a line names a gateway URL that must not be silently replaced. */
export class LineGatewayConfigError extends Error {
  readonly code: LineGatewayErrorCode;
  readonly configuredHost: string | null;
  readonly allowedHosts: Array<string>;

  constructor(
    code: LineGatewayErrorCode,
    message: string,
    configuredHost: string | null,
    allowedHosts: Iterable<string>,
  ) {
    super(message);
    this.name = "LineGatewayConfigError";
    this.code = code;
    this.configuredHost = configuredHost;
    this.allowedHosts = [...allowedHosts];
  }
}

function parseConfiguredGatewayUrl(
  raw: string,
  env: GatewayEnv,
): ResolvedLineGateway {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    throw new LineGatewayConfigError(
      "gateway_url_invalid",
      "settings.gateway_url is not a URL",
      null,
      allowedGatewayHosts(env),
    );
  }
  const host = url.hostname.toLowerCase();
  const allowed =
    url.protocol === "https:" &&
    url.port === "" &&
    url.username === "" &&
    url.password === "" &&
    allowedGatewayHosts(env).has(host);
  if (!allowed) {
    throw new LineGatewayConfigError(
      "gateway_url_host_not_allowed",
      `settings.gateway_url host "${url.hostname}" is not allowed`,
      host,
      allowedGatewayHosts(env),
    );
  }
  return { url: url.origin, source: "configured", hostname: host };
}

/**
 * Resolves the gateway base URL for a line. Empty settings use the default Manus gateway.
 * When `settings.gateway_url` is set, it must be allowed — callers must not substitute another host.
 */
export function resolveLineGatewayUrl(
  settings: unknown,
  env: GatewayEnv = gatewayEnvFromDeno(),
): ResolvedLineGateway {
  const raw =
    settings && typeof settings === "object"
      ? (settings as Record<string, unknown>).gateway_url
      : null;
  if (typeof raw !== "string" || raw.trim() === "") {
    const url = defaultManusGatewayUrl(env);
    return {
      url,
      source: "default",
      hostname: new URL(url).hostname.toLowerCase(),
    };
  }
  return parseConfiguredGatewayUrl(raw, env);
}

/** @deprecated Prefer resolveLineGatewayUrl; throws LineGatewayConfigError on misconfiguration. */
export function lineGatewayUrl(
  settings: unknown,
  env: GatewayEnv = gatewayEnvFromDeno(),
): string {
  return resolveLineGatewayUrl(settings, env).url;
}

export { allowedGatewayHosts } from "./gateway-env.ts";

/**
 * Where a line's calls go: `base` is its own `settings.gateway_url` when that names an allowed
 * host, else `manusBase` (from MANUS_GATEWAY_URL / default). `own` is true when the line explicitly
 * names its gateway in settings (skips the Manus admin API).
 */
export function lineRoute(
  settings: unknown,
  manusBase: string,
  env: GatewayEnv = gatewayEnvFromDeno(),
): { base: string; own: boolean } {
  const resolved = resolveLineGatewayUrl(settings, env);
  const own = resolved.source === "configured";
  return { base: own ? resolved.url : manusBase, own };
}
