// Calls another edge function as the service role, and reads its answer as
// a send outcome.
import type { SendOutcome } from "../types.ts";
import { providerMessageId } from "./providerMessageId.ts";

export type EdgeAnswer = {
  ok: boolean;
  json: Record<string, unknown>;
  /** The platform refused the call before it left. */
  rateLimited?: boolean;
};

/**
 * POSTs `payload` to the edge function `name`. Supabase allows a run only so
 * many calls to other functions a minute and throws on the next one instead of
 * making it; any other throw may have reached the function, so it goes on.
 */
export async function invokeEdgeFn(
  name: string,
  payload: unknown,
): Promise<EdgeAnswer> {
  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const request = fetch(`${supabaseUrl}/functions/v1/${name}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${serviceKey}`,
      "Content-Type": "application/json",
      apikey: serviceKey,
    },
    body: JSON.stringify(payload),
  });
  const res = await request.catch(nullWhenRateLimited);
  if (!res) {
    return { ok: false, json: {}, rateLimited: true };
  }
  const json = await res.json().catch(() => ({}));
  return { ok: res.ok, json };
}

/**
 * The message id under `idKey` on success, else the answer (300 chars). A
 * message the gateway kept in its own queue was not sent.
 */
export function outcome(answer: EdgeAnswer, idKey = "messageId"): SendOutcome {
  if (answer.ok && answer.json.queued === true) {
    return {
      ok: false,
      error: "queued_at_gateway",
      lineDown: Boolean(answer.json.lineStatus),
    };
  }
  if (answer.rateLimited) {
    return { ok: false, error: "rate_limited", rateLimited: true };
  }
  return answer.ok
    ? { ok: true, messageId: providerMessageId(answer.json, idKey) }
    : { ok: false, error: JSON.stringify(answer.json).slice(0, 300) };
}

/** A thrown send as a failed outcome. */
export function thrownOutcome(error: unknown): SendOutcome {
  const message =
    error && typeof error === "object" && "message" in error
      ? (error as { message?: unknown }).message
      : undefined;
  return { ok: false, error: String(message || error).slice(0, 300) };
}

/** Null for the platform's nested-call limit; throws the rest. */
function nullWhenRateLimited(error: unknown): null {
  // Deno.errors.RateLimitError exists only on the platform, so by its name.
  if (
    error instanceof Error &&
    [error.name, error.constructor.name].includes("RateLimitError")
  ) {
    return null;
  }
  throw error;
}
