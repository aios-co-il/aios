import {
  lineGatewayUrl,
  MANUS_GATEWAY_URL,
} from "../_shared/wa-gateway/line-gateway-url.ts";

/**
 * Where a line's calls go: `base` is its own `settings.gateway_url` when that names an allowed
 * host, else `manusBase` (the Manus gateway, which the `MANUS_GATEWAY_URL` secret may override).
 * `own` is compared with the Manus constant, not with `manusBase`: that secret may name the AIOS
 * gateway too, and its lines must still skip the Manus admin API.
 */
export function lineRoute(
  settings: unknown,
  manusBase: string,
): { base: string; own: boolean } {
  const url = lineGatewayUrl(settings);
  const own = url !== MANUS_GATEWAY_URL;
  return { base: own ? url : manusBase, own };
}

/** A line's REST call on `base`, the gateway the line lives on (lineRoute). */
export function gatewayRest(
  base: string,
  path: string,
  method: string,
  apiKey: string,
  body?: unknown,
) {
  return gatewayCall("REST", base, path, method, { "X-Api-Key": apiKey }, body);
}

/**
 * Admin API calls on the gateway at `base`, signed with its worker secret. Only the Manus
 * gateway's secret is configured here, so lines on another gateway never use these.
 */
export function gatewayAdminClient(base: string, workerSecret: string) {
  return function gatewayAdmin(path: string, method: string, body?: unknown) {
    if (!workerSecret) {
      throw new Error(
        "MANUS_GATEWAY_WORKER_SECRET is not configured. Add it to Supabase Edge Function secrets.",
      );
    }
    return gatewayCall(
      "admin",
      base,
      path,
      method,
      { "X-Worker-Secret": workerSecret },
      body,
    );
  };
}

/** One JSON call on a gateway; a non-2xx answer throws with its status and first 300 chars. */
async function gatewayCall(
  kind: "REST" | "admin",
  base: string,
  path: string,
  method: string,
  auth: Record<string, string>,
  body?: unknown,
) {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: { "Content-Type": "application/json", ...auth },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(
      `Gateway ${kind} ${method} ${path} failed: ${res.status} — ${text.slice(0, 300)}`,
    );
  }
  return res.json();
}
