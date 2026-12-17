import { LineGatewayConfigError } from "../_shared/wa-gateway/line-gateway-url.ts";
import { gatewayOf } from "./inbound-message.ts";
import { waFlowLog } from "../_shared/wa-gateway/wa-flow-log.ts";

export function inboundWaTraceId(payload: Record<string, unknown>): string {
  const id = payload.messageId ?? payload.id;
  if (typeof id === "string" && id.trim()) {
    return id.trim().slice(0, 64);
  }
  return crypto.randomUUID();
}

/** Resolves the line gateway or returns a 200 ACK body when settings.gateway_url is invalid. */
export function resolveInboundGateway(
  settings: Record<string, unknown>,
  meta: {
    waTraceId: string;
    tenantId: string;
    integrationId: string;
    instanceId: string;
    event: unknown;
  },
):
  | { ok: true; lineGateway: string }
  | { ok: false; ignored: string; code: string } {
  try {
    const lineGateway = gatewayOf(settings);
    waFlowLog("inbound.accepted", {
      wa_trace_id: meta.waTraceId,
      tenant_id: meta.tenantId,
      integration_id: meta.integrationId,
      instance_id: meta.instanceId,
      gateway_host: new URL(lineGateway).hostname,
      event: meta.event,
    });
    return { ok: true, lineGateway };
  } catch (e) {
    if (e instanceof LineGatewayConfigError) {
      waFlowLog("inbound.gateway_rejected", {
        wa_trace_id: meta.waTraceId,
        tenant_id: meta.tenantId,
        integration_id: meta.integrationId,
        instance_id: meta.instanceId,
        code: e.code,
        configured_host: e.configuredHost,
      });
      return { ok: false, ignored: "gateway_misconfigured", code: e.code };
    }
    throw e;
  }
}
