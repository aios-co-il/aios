// Reads a Green API webhook body without NUL characters. Postgres refuses
// "\u0000" in text and jsonb, so one message carrying it failed every insert,
// the call answered 500, and Green API kept retrying that same notification
// while the line's later messages queued behind it.
import type { GreenWebhook } from "../green-api/payload.ts";

/** Drops NUL characters from every string value of a parsed body. */
function withoutNul(_key: string, value: unknown): unknown {
  return typeof value === "string" ? value.replaceAll("\u0000", "") : value;
}

/** The webhook body, parsed, with NUL characters removed from its strings. */
export async function readWebhookBody(req: Request): Promise<GreenWebhook> {
  return JSON.parse(await req.text(), withoutNul) as GreenWebhook;
}
