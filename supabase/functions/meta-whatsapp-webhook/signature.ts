// Who signed a WhatsApp Cloud API webhook delivery: Meta itself, or Kapso
// forwarding Meta's payload for a number it connected.
import { isKapsoLine } from "../_shared/kapso/cloud-api.ts";
import { hmacSha256Hex, timingSafeEqual } from "../_shared/security.ts";

/** Meta's `x-hub-signature-256`: "sha256=" and the hex HMAC of the body with the app secret. */
async function validSignature(
  rawBody: string,
  signature: string,
  appSecret: string,
): Promise<boolean> {
  const expected = `sha256=${await hmacSha256Hex(appSecret, rawBody)}`;
  return timingSafeEqual(signature, expected);
}

export type WebhookSource = "meta" | "kapso";

/**
 * Who signed this delivery: Meta (`x-hub-signature-256` with the app
 * secret) or Kapso forwarding a Meta-format event for a line it connected
 * (`x-webhook-signature`, hex HMAC with `KAPSO_WEBHOOK_SECRET`). Null when
 * the signature does not match; "unconfigured" when the matching secret is
 * missing.
 */
export async function signedSource(
  request: Request,
  rawBody: string,
  appSecret: string,
  verifyToken: string,
): Promise<WebhookSource | "unconfigured" | null> {
  const kapsoSignature = request.headers.get("x-webhook-signature");
  if (kapsoSignature !== null) {
    const kapsoSecret = Deno.env.get("KAPSO_WEBHOOK_SECRET") ?? "";
    if (!kapsoSecret) {
      return "unconfigured";
    }
    const expected = await hmacSha256Hex(kapsoSecret, rawBody);
    return timingSafeEqual(kapsoSignature.trim().toLowerCase(), expected)
      ? "kapso"
      : null;
  }
  if (!appSecret || !verifyToken) {
    return "unconfigured";
  }
  const signature = request.headers.get("x-hub-signature-256") ?? "";
  return (await validSignature(rawBody, signature, appSecret)) ? "meta" : null;
}

/** A Kapso-signed event only touches Kapso lines, and a Meta-signed one only direct lines. */
export function sentByLineProvider(
  source: WebhookSource,
  settings: unknown,
): boolean {
  const lineSettings =
    settings && typeof settings === "object"
      ? (settings as Record<string, unknown>)
      : null;
  return isKapsoLine(lineSettings) === (source === "kapso");
}
