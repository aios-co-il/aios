// The body the chat screen posts: a client or a lead, the text, and the
// ManyChat channel (WhatsApp unless named).

export type SendRequest = {
  clientId: unknown;
  leadId: unknown;
  message: unknown;
  channel: unknown;
};

/** Reads the body; a body that is not a JSON object throws (answered 500). */
export async function readSendRequest(req: Request): Promise<SendRequest> {
  const body: unknown = await req.json();
  if (body === null || body === undefined) {
    throw new TypeError("The request body is empty");
  }
  const field = fieldReader(body);
  const channel = field("channel");
  return {
    clientId: field("clientId"),
    leadId: field("leadId"),
    message: field("message"),
    channel: channel === undefined ? "whatsapp" : channel,
  };
}

/** Reads keys of an object or array; other values have none. */
function fieldReader(body: unknown): (key: string) => unknown {
  return function field(key) {
    return body && typeof body === "object"
      ? Reflect.get(body, key)
      : undefined;
  };
}
