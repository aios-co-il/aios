import { resolveLineGatewayBase } from "../_shared/wa-gateway/line-gateway-resolve.ts";

function jsonResponse(
  body: unknown,
  status: number,
  cors: Record<string, string>,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });
}

/** The gateway's status body; the fields the caller persists, plus whatever else it sent. */
export type GatewayStatus = {
  success?: boolean;
  status?: unknown;
  phoneNumber?: unknown;
  [field: string]: unknown;
};

/**
 * The line's status from its gateway, or the reply to send instead: a 400 when
 * settings.gateway_url is refused (nothing is fetched), the gateway's error otherwise.
 */
export async function loadInstanceStatus(line: {
  settings: unknown;
  corsHeaders: Record<string, string>;
  integrationId?: string;
  instanceId: string;
  apiKey: string;
}): Promise<{ data: GatewayStatus } | { reply: Response }> {
  const gateway = resolveLineGatewayBase(line.settings, {
    integrationId: line.integrationId,
  });
  if (!gateway.ok) {
    return { reply: jsonResponse(gateway.body, 400, line.corsHeaders) };
  }
  const res = await fetch(
    `${gateway.base}/api/v1/instances/${line.instanceId}/status`,
    { headers: { "X-Api-Key": line.apiKey } },
  );
  const text = await res.text();
  let data: GatewayStatus;
  try {
    data = JSON.parse(text);
  } catch {
    data = { raw: text };
  }
  if (!res.ok) {
    const error = { error: "Gateway error", status: res.status, details: data };
    return { reply: jsonResponse(error, res.status, line.corsHeaders) };
  }
  return { data };
}
