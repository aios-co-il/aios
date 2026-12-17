import {
  allowedGatewayHosts,
  gatewayEnvFromDeno,
  type GatewayEnv,
} from "./gateway-env.ts";
import {
  LineGatewayConfigError,
  resolveLineGatewayUrl,
} from "./line-gateway-url.ts";

export type GatewayPreflightIssue = {
  code: string;
  configured_host: string | null;
  allowed_hosts: Array<string>;
  message: string;
};

/** Non-throwing check used by health probes and admin diagnostics. */
export function inspectLineGatewaySettings(
  settings: unknown,
  env: GatewayEnv = gatewayEnvFromDeno(),
): GatewayPreflightIssue | null {
  const raw =
    settings && typeof settings === "object"
      ? (settings as Record<string, unknown>).gateway_url
      : null;
  if (typeof raw !== "string" || raw.trim() === "") {
    return null;
  }
  try {
    resolveLineGatewayUrl(settings, env);
    return null;
  } catch (e) {
    if (e instanceof LineGatewayConfigError) {
      return {
        code: e.code,
        configured_host: e.configuredHost,
        allowed_hosts: e.allowedHosts,
        message: e.message,
      };
    }
    return {
      code: "gateway_url_unknown",
      configured_host: null,
      allowed_hosts: [...allowedGatewayHosts(env)],
      message: e instanceof Error ? e.message : String(e),
    };
  }
}
