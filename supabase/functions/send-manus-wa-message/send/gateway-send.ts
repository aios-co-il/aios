// send-manus-wa-message: posts the message to the line's WhatsApp gateway,
// with one retry on a 5xx or the gateway's own timeout.
import type { Json } from "../../_shared/database.types.ts";
import { lineGatewayUrl } from "../../_shared/wa-gateway/line-gateway-url.ts";
import type { ManusLine } from "../line/choose-line.ts";

/** The gateway's JSON answer, or `{ raw }` for one that is not JSON (typed as the gateway documents it, unchecked). */
export type GatewayReply = { [key: string]: Json | undefined };

/**
 * `sent`: the gateway accepted the message. `unknown`: our fetch timed out,
 * so the message may or may not have gone out.
 */
export type GatewayResult =
  { kind: "sent"; reply: GatewayReply } | { kind: "unknown" };

const MAX_ATTEMPTS = 2;
// Was 25 s, too short: Manus can take 30-40 s on slow paths.
const FETCH_TIMEOUT_MS = 60000;

/**
 * Sends `message` to `to` (a group's chat id or a phone). Throws when the
 * gateway refuses it or every attempt fails.
 *
 * IMPORTANT: no retry after our own AbortError/timeout. The request has often
 * already reached the gateway and the message gone out, so a retry would
 * deliver it twice. Only the gateway's own timeout in the body, a 5xx or a
 * network error is retried.
 */
export async function sendToGateway(
  manus: ManusLine,
  to: string,
  groupChatId: string | undefined,
  message: string,
): Promise<GatewayResult> {
  const { line, instanceId, apiKey } = manus;
  const url = groupChatId
    ? `${lineGatewayUrl(line.settings)}/api/v1/instances/${instanceId}/send/group`
    : `${lineGatewayUrl(line.settings)}/api/v1/instances/${instanceId}/send/text`;
  const payload = groupChatId
    ? { groupId: groupChatId, body: message }
    : { to, body: message };
  console.log(
    "[send-manus-wa] POST",
    url,
    "to=",
    to,
    "instanceId=",
    instanceId,
    "messageLen=",
    message.length,
  );

  let res: Response | null = null;
  let respData: GatewayReply | null = null;
  let lastErr: unknown = null;
  let abortedOnce = false;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const outcome = await postOnce(url, apiKey, payload, attempt);
    if ("error" in outcome) {
      res = outcome.res ?? res;
      lastErr = outcome.error;
      if (outcome.aborted) {
        abortedOnce = true;
        // We cannot know whether the gateway delivered it; a retry risks a duplicate.
        break;
      }
    } else {
      ({ res, respData } = outcome);
      if (res.ok && respData?.success !== false) {
        return { kind: "sent", reply: outcome.respData };
      }
      if (!isGatewayTimeout(respData) && res.status < 500) {
        // A client error: retrying will not help.
        break;
      }
      lastErr = new Error(
        `Manus WA error [${res.status}]: ${outcome.respText.slice(0, 300)}`,
      );
    }
    if (attempt < MAX_ATTEMPTS) {
      await new Promise((r) => setTimeout(r, 2000));
    }
  }

  if (abortedOnce && (!res || !res.ok)) {
    console.warn(
      '[send-manus-wa] aborted without confirmation — returning 202 to signal "delivery unknown, do not retry"',
    );
    return { kind: "unknown" };
  }
  throw (
    lastErr ||
    new Error(
      `Manus WA error [${res?.status ?? "no-response"}]: ${JSON.stringify(respData)}`,
    )
  );
}

type Attempt =
  | { res: Response; respText: string; respData: GatewayReply }
  | { error: unknown; aborted: boolean; res?: Response };

/** One POST to the gateway, logged; a thrown fetch becomes `error`. */
async function postOnce(
  url: string,
  apiKey: string,
  payload: Record<string, unknown>,
  attempt: number,
): Promise<Attempt> {
  const started = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  let res: Response | undefined;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "X-Api-Key": apiKey, "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    clearTimeout(timer);
    const respText = await res.text();
    let respData: GatewayReply;
    try {
      respData = JSON.parse(respText);
    } catch {
      respData = { raw: respText };
    }
    console.log("[send-manus-wa] attempt", attempt, "response", {
      status: res.status,
      ok: res.ok,
      elapsedMs: Date.now() - started,
      body: respText.slice(0, 500),
    });
    return { res, respText, respData };
  } catch (err) {
    clearTimeout(timer);
    const aborted = err instanceof Error && err.name === "AbortError";
    console.error(
      "[send-manus-wa] attempt",
      attempt,
      aborted
        ? "aborted (timeout) — NOT retrying to avoid duplicate delivery"
        : "fetch error",
      {
        elapsedMs: Date.now() - started,
        msg: err instanceof Error ? err.message : undefined,
      },
    );
    return { error: err, aborted, res };
  }
}

/** The gateway reports its own timeout (e.g. "timeout of 8000ms exceeded"): a retry is safe. */
function isGatewayTimeout(respData: GatewayReply | null): boolean {
  return (
    typeof respData?.error === "string" &&
    /timeout of \d+ms exceeded/i.test(respData.error)
  );
}
