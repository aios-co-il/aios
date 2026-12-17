import { waFlowLog } from "../../wa-gateway/wa-flow-log.ts";

export function logCarmenReplyDispatch(fields: {
  waTraceId: string | null;
  fnName: string;
  automationId: string;
  integrationId: string | null;
  tenantId: string;
  isGroup: boolean;
}): void {
  waFlowLog("carmen_reply.dispatch", {
    wa_trace_id: fields.waTraceId,
    fn: fields.fnName,
    automation_id: fields.automationId,
    integration_id: fields.integrationId,
    tenant_id: fields.tenantId,
    is_group: fields.isGroup,
  });
}
