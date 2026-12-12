import type { ManusEvent } from "../payload/normalize.ts";
import type { Contact } from "../turn/contact.ts";
import type { ManusLine, TurnText } from "../turn/context.ts";
import { privateCarmenTurn } from "./carmen-turn.ts";
import { storePrivateMessage } from "./store.ts";

/** A private message: store it under its client or lead, then hand it on. */
export async function handlePrivateMessage(
  line: ManusLine,
  event: ManusEvent,
  contact: Contact,
  text: TurnText,
): Promise<Response> {
  const stored = await storePrivateMessage(line, event.payload, contact, text);
  if (stored instanceof Response) {
    return stored;
  }
  return await privateCarmenTurn(line, event, contact, text, stored);
}
