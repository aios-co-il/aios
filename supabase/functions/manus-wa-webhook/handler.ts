import { serviceClient } from "../_shared/agent-channel/store.ts";
import { checkLineSecret } from "./line/check-secret.ts";
import { findLine, secretOf } from "./line/find-line.ts";
import { logEvent, logRawShape } from "./payload/log.ts";
import { readManusEvent } from "./payload/normalize.ts";
import { pickObj } from "./payload/pick-obj.ts";
import { ok } from "./payload/respond.ts";
import { handleMessageAck } from "./receipts/message-ack.ts";
import type { Json } from "../_shared/database.types.ts";
import { openLine } from "./turn/context.ts";
import { handleMessage } from "./turn/handle-message.ts";

/**
 * One Manus gateway event: find its line, check the secret, then mark a
 * receipt or handle a message. Every other event is acknowledged and ignored.
 */
export async function handleManusPayload(
  req: Request,
  outer: Record<string, Json>,
): Promise<Response> {
  try {
    const supabase = serviceClient();
    logRawShape(outer);

    const event = readManusEvent(outer);
    const call = { req, outer, inner: event.inner };
    const headerSecret = secretOf(call);
    const found = await findLine(supabase, call);
    if (found instanceof Response) {
      return found;
    }

    const { integ, instanceId } = found;
    const settings = pickObj(integ.settings) || {};
    const refused = await checkLineSecret(
      supabase,
      integ,
      settings,
      headerSecret,
      instanceId,
    );
    if (refused) {
      return refused;
    }

    const line = openLine(supabase, integ, settings, event);
    const { payload } = event;
    if (payload.event === "message_ack") {
      return await handleMessageAck(line, payload);
    }

    logEvent(payload, instanceId);
    if (payload.event !== "message") {
      return ok({ received: true, ignored: payload.event });
    }
    return await handleMessage(line, event);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Unknown error";
    console.error("manus-wa-webhook error:", msg);
    return ok({ error: msg }, 500);
  }
}
