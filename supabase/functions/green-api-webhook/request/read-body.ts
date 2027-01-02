// Reads a Green API webhook body without NUL characters. Postgres refuses
// "\u0000" in text and jsonb, so one message carrying it failed every insert,
// the call answered 500, and Green API kept retrying that same notification
// while the line's later messages queued behind it.
import {
  readWebhookJson,
  type WebhookBodyRead,
} from "../../_shared/http/webhook-body.ts";
import type { GreenWebhook } from "../green-api/payload.ts";

/** Drops NUL characters from every string value of a parsed body. */
function withoutNul(_key: string, value: unknown): unknown {
  return typeof value === "string" ? value.replaceAll("\u0000", "") : value;
}

/**
 * The webhook body, parsed, with NUL characters removed from its strings; a
 * refusal for a call that is not a POST with a JSON object body.
 */
export async function readWebhookBody(
  req: Request,
): Promise<WebhookBodyRead<GreenWebhook>> {
  return await readWebhookJson<GreenWebhook>(req, withoutNul);
}
