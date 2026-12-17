import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import type { Database } from "../_shared/database.types.ts";
import { LineGatewayConfigError } from "../_shared/wa-gateway/line-gateway-url.ts";
import { gatewayOf, manusInbound } from "./inbound-message.ts";
import { waFlowLog } from "../_shared/wa-gateway/wa-flow-log.ts";

export type InboundMediaAuth = {
  apiKey?: string;
  gateway?: string;
  supabase?: SupabaseClient<Database>;
  tenantId?: string;
};

/** Resolves gateway + trace id and builds inbound handle + media auth, or an early ACK. */
export function inboundGatewayContext(
  payload: Record<string, unknown>,
  settings: Record<string, unknown>,
  meta: {
    tenantId: string;
    integrationId: string;
    instanceId: string;
    event: unknown;
  },
  integ: { api_key: string | null | undefined },
  respond: (body: Record<string, unknown>, status: number) => Response,
  supabase: SupabaseClient<Database>,
  fetcher: typeof fetch,
):
  | {
      lineGateway: string;
      waTraceId: string;
      inbound: ReturnType<typeof manusInbound>;
      mediaAuth: InboundMediaAuth;
    }
  | { response: Response } {
  const gateway = inboundGatewayReady(payload, settings, meta, respond);
  if ("response" in gateway) {
    return gateway;
  }
  const { lineGateway, waTraceId } = gateway;
  const inbound = manusInbound(payload, integ.api_key, fetcher, lineGateway);
  return {
    lineGateway,
    waTraceId,
    inbound,
    mediaAuth: {
      apiKey: integ.api_key ?? undefined,
      gateway: lineGateway,
      supabase,
      tenantId: meta.tenantId,
    },
  };
}

/** Ready to handle inbound media, or a 200 ACK when line gateway_url is invalid. */
export function inboundGatewayReady(
  payload: Record<string, unknown>,
  settings: Record<string, unknown>,
  meta: {
    tenantId: string;
    integrationId: string;
    instanceId: string;
    event: unknown;
  },
  respond: (body: Record<string, unknown>, status: number) => Response,
): { lineGateway: string; waTraceId: string } | { response: Response } {
  const opened = openInboundLine(payload, settings, meta);
  if (!opened.ok) {
    return {
      response: respond(
        { received: true, ignored: opened.ignored, code: opened.code },
        200,
      ),
    };
  }
  return { lineGateway: opened.lineGateway, waTraceId: opened.waTraceId };
}

/** Opens the line gateway for one webhook payload; returns trace id for Carmen/outbound correlation. */
export function openInboundLine(
  payload: Record<string, unknown>,
  settings: Record<string, unknown>,
  meta: {
    tenantId: string;
    integrationId: string;
    instanceId: string;
    event: unknown;
  },
):
  | { ok: true; lineGateway: string; waTraceId: string }
  | { ok: false; ignored: string; code: string } {
  const waTraceId = inboundWaTraceId(payload);
  const step = resolveInboundGateway(settings, { ...meta, waTraceId });
  if (!step.ok) {
    return step;
  }
  return { ok: true, lineGateway: step.lineGateway, waTraceId };
}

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
