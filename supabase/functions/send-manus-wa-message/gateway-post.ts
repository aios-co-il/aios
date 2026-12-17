import { logOutboundGatewayResponse } from "./outbound-log.ts";

export type GatewayPostResult =
  | { kind: "ok"; respData: Record<string, unknown> }
  | { kind: "unknown"; response: Response }
  | { kind: "error"; error: Error };

/** POST to the line gateway with limited retries; never retries client abort (duplicate risk). */
export async function postToManusGateway(input: {
  url: string;
  apiKey: string;
  payload: Record<string, unknown>;
  traceId: string | null;
  tenantId: string;
  integrationId: string;
  gatewayHostname: string;
  corsHeaders: Record<string, string>;
}): Promise<GatewayPostResult> {
  const MAX_ATTEMPTS = 2;
  const FETCH_TIMEOUT_MS = 60000;
  let res: Response | null = null;
  let respText = "";
  let respData: Record<string, unknown> = {};
  let lastErr: Error | null = null;
  let abortedOnce = false;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const started = Date.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    try {
      res = await fetch(input.url, {
        method: "POST",
        headers: {
          "X-Api-Key": input.apiKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(input.payload),
        signal: controller.signal,
      });
      clearTimeout(timer);
      respText = await res.text();
      try {
        respData = JSON.parse(respText) as Record<string, unknown>;
      } catch {
        respData = { raw: respText };
      }
      logOutboundGatewayResponse({
        traceId: input.traceId,
        tenantId: input.tenantId,
        integrationId: input.integrationId,
        gatewayHostname: input.gatewayHostname,
        attempt,
        status: res.status,
        ok: res.ok,
        elapsedMs: Date.now() - started,
      });

      const isManusTimeout =
        typeof respData.error === "string" &&
        /timeout of \d+ms exceeded/i.test(respData.error);
      if (res.ok && respData.success !== false) {
        break;
      }
      if (!isManusTimeout && res.status < 500) {
        break;
      }
      lastErr = new Error(
        `Manus WA error [${res.status}]: ${respText.slice(0, 300)}`,
      );
    } catch (err: unknown) {
      clearTimeout(timer);
      const elapsed = Date.now() - started;
      const isAbort = err instanceof Error && err.name === "AbortError";
      console.error(
        "[send-manus-wa] attempt",
        attempt,
        isAbort
          ? "aborted (timeout) — NOT retrying to avoid duplicate delivery"
          : "fetch error",
        {
          elapsedMs: elapsed,
          msg: err instanceof Error ? err.message : String(err),
        },
      );
      lastErr = err instanceof Error ? err : new Error(String(err));
      if (isAbort) {
        abortedOnce = true;
        break;
      }
    }
    if (attempt < MAX_ATTEMPTS) {
      await new Promise((r) => setTimeout(r, 2000));
    }
  }

  if (abortedOnce && (!res || !res.ok)) {
    console.warn(
      '[send-manus-wa] aborted without confirmation — returning 202 to signal "delivery unknown, do not retry"',
    );
    return {
      kind: "unknown",
      response: new Response(
        JSON.stringify({
          success: false,
          delivered: "unknown",
          error:
            "Manus gateway did not respond within timeout; message may or may not have been delivered. Not retried to avoid duplicate sends.",
        }),
        {
          status: 202,
          headers: { ...input.corsHeaders, "Content-Type": "application/json" },
        },
      ),
    };
  }

  if (!res || !res.ok || respData.success === false) {
    return {
      kind: "error",
      error:
        lastErr ??
        new Error(
          `Manus WA error [${res?.status ?? "no-response"}]: ${JSON.stringify(respData)}`,
        ),
    };
  }
  return { kind: "ok", respData };
}
