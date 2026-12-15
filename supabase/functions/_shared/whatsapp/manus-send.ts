/** The one way an edge function sends from a Manus line (send-manus-wa-message). */
import type { SendKind } from "../client-card/send-kind.ts";
import {
  postWaSend,
  SEND_MANUS_FN,
  type WaSendOutcome,
} from "./send-result.ts";

/**
 * One send from a Manus line through send-manus-wa-message, as the service role of this
 * deployment: the call every edge function makes instead of its own fetch.
 */
export function postManusWaSend(
  sendKind: SendKind,
  body: Record<string, unknown>,
  fetchImpl: typeof fetch = fetch,
): Promise<WaSendOutcome> {
  return postWaSend({
    fetchImpl,
    supabaseUrl: Deno.env.get("SUPABASE_URL") ?? "",
    serviceRoleKey: Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    functionName: SEND_MANUS_FN,
    sendKind,
    body,
  });
}

/** Whether the sender answered 2xx: the call reached it and it took the send. */
export function senderAccepted(outcome: WaSendOutcome): boolean {
  return outcome.httpStatus !== null && outcome.httpStatus < 300;
}
