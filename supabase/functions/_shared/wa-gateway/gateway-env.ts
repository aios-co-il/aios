/** The Manus-hosted WhatsApp gateway default (before per-line gateway_url). */
export const MANUS_GATEWAY_URL = "https://whatsappgw-pzpyrrww.manus.space";

/** Edge secrets that define which gateway hosts a line may use. */
export type GatewayEnv = {
  allowList?: string;
  manusGatewayUrl?: string;
  waGatewayUrl?: string;
};

/** Reads gateway-related env vars (injectable in tests). */
export function gatewayEnvFromDeno(): GatewayEnv {
  return {
    allowList: Deno.env.get("WA_GATEWAY_ALLOWED_HOSTS") ?? undefined,
    manusGatewayUrl: Deno.env.get("MANUS_GATEWAY_URL") ?? undefined,
    waGatewayUrl: Deno.env.get("WA_GATEWAY_URL") ?? undefined,
  };
}

function httpsOrigin(raw: string, label: string): string {
  const trimmed = raw.trim();
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    throw new Error(`${label} is not a URL`);
  }
  if (
    url.protocol !== "https:" ||
    url.port !== "" ||
    url.username !== "" ||
    url.password !== ""
  ) {
    throw new Error(`${label} must be an https origin without credentials`);
  }
  return url.origin;
}

/** Manus gateway base URL: `MANUS_GATEWAY_URL` when set, else the built-in default. */
export function defaultManusGatewayUrl(
  env: GatewayEnv = gatewayEnvFromDeno(),
): string {
  const override = env.manusGatewayUrl?.trim();
  if (!override) {
    return MANUS_GATEWAY_URL;
  }
  return httpsOrigin(override, "MANUS_GATEWAY_URL");
}

/** Host names a line may set in `settings.gateway_url`. */
export function allowedGatewayHosts(
  env: GatewayEnv = gatewayEnvFromDeno(),
): Set<string> {
  const hosts = new Set<string>();
  hosts.add(new URL(defaultManusGatewayUrl(env)).hostname.toLowerCase());
  const wa = env.waGatewayUrl?.trim();
  if (wa) {
    try {
      hosts.add(new URL(wa).hostname.toLowerCase());
    } catch {
      console.error(
        "[wa-gateway] WA_GATEWAY_URL is not a URL; ignoring for allowlist",
      );
    }
  }
  for (const host of (env.allowList ?? "").split(",")) {
    const trimmed = host.trim().toLowerCase();
    if (trimmed) {
      hosts.add(trimmed);
    }
  }
  return hosts;
}
