import { isAllowedGrokWebhookUrl } from "../_shared/project-routes/grok-destination.ts";
import { HttpError } from "./auth.ts";

type Body = Record<string, unknown>;

/** Parsed grok webhook fields from the request body. */
export type GrokPatch = {
  url: string | null;
  auth: "bearer" | "hmac" | null;
  signatureHeader: string | null;
  secret: string | null;
  clearSecret: boolean;
};

export function parseGrokPatch(body: Body): GrokPatch {
  const rawUrl = body.grok_webhook_url;
  const url =
    rawUrl === null || rawUrl === ""
      ? null
      : String(rawUrl ?? "").trim() || null;
  const authRaw = body.grok_webhook_auth;
  const auth =
    authRaw === null || authRaw === ""
      ? null
      : authRaw === "bearer" || authRaw === "hmac"
        ? authRaw
        : null;
  if (authRaw != null && authRaw !== "" && !auth) {
    throw new HttpError(400, "grok_webhook_auth must be bearer or hmac");
  }
  const signatureHeader = optionalText(body.grok_webhook_signature_header);
  const secret = optionalText(body.grok_webhook_secret);
  const clearSecret = body.clear_grok_webhook_secret === true;
  return { url, auth, signatureHeader, secret, clearSecret };
}

function optionalText(value: unknown): string | null {
  if (value === null || value === undefined || value === "") {
    return null;
  }
  return String(value).trim() || null;
}

export function validateGrokPatch(patch: GrokPatch): void {
  if (patch.url && !isAllowedGrokWebhookUrl(patch.url)) {
    throw new HttpError(
      400,
      "Grok webhook URL must be https://api2.cursor.sh/…",
    );
  }
  if (patch.url && !patch.auth) {
    throw new HttpError(400, "Choose Bearer or HMAC when a webhook URL is set");
  }
  if (patch.auth === "hmac" && patch.signatureHeader) {
    if (!/^[A-Za-z0-9_-]+$/.test(patch.signatureHeader)) {
      throw new HttpError(400, "Invalid signature header name");
    }
  }
}
