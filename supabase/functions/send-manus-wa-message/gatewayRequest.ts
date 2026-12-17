import {
  readGatewayResponse,
  parseJsonOrRaw,
  thrownMessage,
  thrownName,
} from "../_shared/manus/contracts.ts";

/** Preserve gateway retries while refusing a retry after an uncertain client timeout. */
export async function sendGatewayRequest(
  url: string,
  apiKey: string,
  payload: { groupId: string; body: unknown } | { to: string; body: unknown },
) {
  // IMPORTANT: Do NOT retry on client-side AbortError/timeout. When our fetch times out,
  // the request often already reached Manus and a message was actually delivered to WhatsApp.
  // A naive retry then results in the recipient getting the same message twice.
  // We only retry on: explicit Manus-internal timeout reported in response body, or 5xx responses.
  const MAX_ATTEMPTS = 2;
  const FETCH_TIMEOUT_MS = 60000; // was 25s — too short; Manus can take 30-40s on slow paths
  let res: Response | null = null;
  let respText = "";
  let respData: ReturnType<typeof parseJsonOrRaw> = null;
  let lastErr: unknown = null;
  let abortedOnce = false;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const started = Date.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    try {
      res = await fetch(url, {
        method: "POST",
        headers: { "X-Api-Key": apiKey, "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      clearTimeout(timer);
      respText = await res.text();
      respData = parseJsonOrRaw(respText);
      const elapsed = Date.now() - started;
      console.log("[send-manus-wa] attempt", attempt, "response", {
        status: res.status,
        ok: res.ok,
        elapsedMs: elapsed,
        body: respText.slice(0, 500),
      });

      // Manus-internal timeout in body (e.g. "timeout of 8000ms exceeded") => Manus itself reports failure, retry is safer.
      const respError = readGatewayResponse(respData).error;
      const isManusTimeout =
        typeof respError === "string" &&
        /timeout of \d+ms exceeded/i.test(respError);
      if (res.ok && readGatewayResponse(respData).success !== false) {
        break;
      }
      if (!isManusTimeout && res.status < 500) {
        // non-retryable client error
        break;
      }
      lastErr = new Error(
        `Manus WA error [${res.status}]: ${respText.slice(0, 300)}`,
      );
    } catch (err) {
      clearTimeout(timer);
      const elapsed = Date.now() - started;
      const isAbort = thrownName(err) === "AbortError";
      console.error(
        "[send-manus-wa] attempt",
        attempt,
        isAbort
          ? "aborted (timeout) — NOT retrying to avoid duplicate delivery"
          : "fetch error",
        { elapsedMs: elapsed, msg: thrownMessage(err) },
      );
      lastErr = err;
      if (isAbort) {
        abortedOnce = true;
        // Stop the loop: we cannot know if Manus delivered the message or not, and a retry would risk a duplicate.
        break;
      }
    }

    if (attempt < MAX_ATTEMPTS) {
      await new Promise((r) => setTimeout(r, 2000));
    }
  }

  return { res, respData, lastErr, abortedOnce };
}
