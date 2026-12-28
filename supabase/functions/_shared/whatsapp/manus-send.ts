/** The one way an edge function sends from a Manus line (send-manus-wa-message). */
import type { SendKind } from "../client-card/send-kind.ts";
import {
  postWaSend,
  SEND_MANUS_FN,
  type WaSendOutcome,
} from "./send-result.ts";

/** Sends one file from a Manus line, behind the same guards. */
const SEND_MANUS_FILE_FN = "send-manus-wa-file";

/**
 * One send from a Manus line through send-manus-wa-message, as the service role of this
 * deployment: the call every edge function makes instead of its own fetch.
 */
export function postManusWaSend(
  sendKind: SendKind,
  body: Record<string, unknown>,
  fetchImpl: typeof fetch = fetch,
): Promise<WaSendOutcome> {
  return postManusWa(SEND_MANUS_FN, sendKind, body, fetchImpl);
}

/** Like postManusWaSend, for one file by its link (send-manus-wa-file). */
export function postManusWaFile(
  sendKind: SendKind,
  body: Record<string, unknown>,
  fetchImpl: typeof fetch = fetch,
): Promise<WaSendOutcome> {
  return postManusWa(SEND_MANUS_FILE_FN, sendKind, body, fetchImpl);
}

/** One service-role call to a Manus sender of this deployment. */
function postManusWa(
  functionName: string,
  sendKind: SendKind,
  body: Record<string, unknown>,
  fetchImpl: typeof fetch,
): Promise<WaSendOutcome> {
  return postWaSend({
    fetchImpl,
    supabaseUrl: Deno.env.get("SUPABASE_URL") ?? "",
    serviceRoleKey: Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    functionName,
    sendKind,
    body,
  });
}

/** Whether the sender answered 2xx: the call reached it and it took the send. */
export function senderAccepted(outcome: WaSendOutcome): boolean {
  return outcome.httpStatus !== null && outcome.httpStatus < 300;
}
