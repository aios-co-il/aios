import {
  LineGatewayConfigError,
  resolveLineGatewayUrl,
} from "../_shared/wa-gateway/line-gateway-url.ts";
import { waFlowLog } from "../_shared/wa-gateway/wa-flow-log.ts";

export function parseWaTraceId(value: unknown): string | null {
  return typeof value === "string" && value.trim()
    ? value.trim().slice(0, 64)
    : null;
}

export type ResolvedOutboundGateway =
  | { ok: true; base: string; hostname: string }
  | {
      ok: false;
      response: Response;
    };

/** Resolves the gateway base for a send, or a 422 Response when misconfigured. */
export function resolveOutboundGateway(
  settings: unknown,
  meta: {
    traceId: string | null;
    tenantId: string;
    integrationId: string;
    instanceId: string;
    corsHeaders: Record<string, string>;
  },
): ResolvedOutboundGateway {
  try {
    const resolved = resolveLineGatewayUrl(settings);
    return { ok: true, base: resolved.url, hostname: resolved.hostname };
  } catch (e) {
    if (e instanceof LineGatewayConfigError) {
      waFlowLog("outbound_send.gateway_rejected", {
        wa_trace_id: meta.traceId,
        tenant_id: meta.tenantId,
        integration_id: meta.integrationId,
        instance_id: meta.instanceId,
        code: e.code,
        configured_host: e.configuredHost,
        allowed_hosts: e.allowedHosts,
      });
      return {
        ok: false,
        response: new Response(
          JSON.stringify({
            success: false,
            error: "gateway_url_misconfigured",
            code: e.code,
            configuredHost: e.configuredHost,
            allowedHosts: e.allowedHosts,
          }),
          {
            status: 422,
            headers: {
              ...meta.corsHeaders,
              "Content-Type": "application/json",
            },
          },
        ),
      };
    }
    throw e;
  }
}

/** Gateway send URL for text or group, or a 422 when the line gateway is misconfigured. */
export function outboundGatewaySendUrl(
  settings: unknown,
  instanceId: string,
  groupChatId: string | null,
  meta: Parameters<typeof resolveOutboundGateway>[1],
): ResolvedOutboundGateway & { url?: string } {
  const gateway = resolveOutboundGateway(settings, meta);
  if (!gateway.ok) {
    return gateway;
  }
  const path = groupChatId ? "send/group" : "send/text";
  return {
    ok: true,
    base: gateway.base,
    hostname: gateway.hostname,
    url: `${gateway.base}/api/v1/instances/${instanceId}/${path}`,
  };
}
