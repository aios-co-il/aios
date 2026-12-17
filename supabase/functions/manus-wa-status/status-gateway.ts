import { resolveLineGatewayBase } from "../_shared/wa-gateway/line-gateway-resolve.ts";

const JSON_HEADERS = (cors: Record<string, string>) => ({
  ...cors,
  "Content-Type": "application/json",
});

/** Resolves the status endpoint base, or a 400 when settings.gateway_url is disallowed. */
export function statusGatewayBase(
  lineSettings: unknown,
  corsHeaders: Record<string, string>,
  integrationId?: string,
): Response | string {
  const gateway = resolveLineGatewayBase(lineSettings, { integrationId });
  if (!gateway.ok) {
    return new Response(JSON.stringify(gateway.body), {
      status: 400,
      headers: { ...JSON_HEADERS(corsHeaders), "X-Line-Gateway-Refused": "1" },
    });
  }
  return gateway.base;
}

export type InstanceStatusFetch =
  | { kind: "refused"; response: Response }
  | { kind: "gateway"; response: Response };

/** Status fetch, or a refusal when settings.gateway_url is disallowed. */
export async function loadInstanceStatus(
  lineSettings: unknown,
  corsHeaders: Record<string, string>,
  integrationId: string | undefined,
  instanceId: string,
  apiKey: string,
): Promise<InstanceStatusFetch> {
  const base = statusGatewayBase(lineSettings, corsHeaders, integrationId);
  if (base instanceof Response) {
    return { kind: "refused", response: base };
  }
  const response = await fetch(
    `${base}/api/v1/instances/${instanceId}/status`,
    {
      headers: { "X-Api-Key": apiKey },
    },
  );
  return { kind: "gateway", response };
}
