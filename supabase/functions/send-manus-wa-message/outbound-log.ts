import {
  maskPhoneDigits,
  waFlowLog,
} from "../_shared/wa-gateway/wa-flow-log.ts";

export function logOutboundStart(fields: {
  traceId: string | null;
  tenantId: string;
  integrationId: string;
  instanceId: string;
  gatewayHostname: string;
  groupChatId: string | null;
  to: string;
  messageLen: number;
}): void {
  waFlowLog("outbound_send.start", {
    wa_trace_id: fields.traceId,
    tenant_id: fields.tenantId,
    integration_id: fields.integrationId,
    instance_id: fields.instanceId,
    gateway_host: fields.gatewayHostname,
    destination: fields.groupChatId ? "group" : maskPhoneDigits(fields.to),
    message_len: fields.messageLen,
  });
}

export function logOutboundGatewayResponse(fields: {
  traceId: string | null;
  tenantId: string;
  integrationId: string;
  gatewayHostname: string;
  attempt: number;
  status: number;
  ok: boolean;
  elapsedMs: number;
}): void {
  waFlowLog("outbound_send.gateway_response", {
    wa_trace_id: fields.traceId,
    tenant_id: fields.tenantId,
    integration_id: fields.integrationId,
    attempt: fields.attempt,
    status: fields.status,
    ok: fields.ok,
    elapsed_ms: fields.elapsedMs,
    gateway_host: fields.gatewayHostname,
  });
}
