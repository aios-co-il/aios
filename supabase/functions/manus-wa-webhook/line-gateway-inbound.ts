import { resolveLineGatewayBase } from "../_shared/wa-gateway/line-gateway-resolve.ts";

/**
 * The receiving line's gateway for the webhook's outbound calls (reactions, media), or null
 * when its settings.gateway_url is refused. Never throws: inbound messages and acks are
 * stored either way. `lineGatewayUrl` logs the refusal (reason, host, integrationId).
 */
export function inboundLineGateway(
  settings: unknown,
  integrationId: string,
): string | null {
  const resolved = resolveLineGatewayBase(settings, { integrationId });
  return resolved.ok ? resolved.base : null;
}
