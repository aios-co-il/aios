// Reads the JSON body of a public webhook. A call that is not a POST, or whose
// body is empty, not JSON or not an object, is the caller's mistake: it gets a
// 4xx instead of the 500 a thrown SyntaxError gave scanners sending bare GETs.

/** The parsed body, or the status and error text that refuse the call. */
export type WebhookBodyRead<T> =
  { ok: true; body: T } | { ok: false; status: 400 | 405; error: string };

/** A POST call's body when it is a JSON object; a refusal otherwise. */
export async function readWebhookJson<T = Record<string, unknown>>(
  req: Request,
  reviver?: (key: string, value: unknown) => unknown,
): Promise<WebhookBodyRead<T>> {
  if (req.method !== "POST") {
    console.warn(`Webhook refused: method ${req.method}`);
    return { ok: false, status: 405, error: "Method not allowed" };
  }

  let body: unknown;
  try {
    body = JSON.parse(await req.text(), reviver);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    console.warn(`Webhook refused: body is not JSON (${reason})`);
    return { ok: false, status: 400, error: "Invalid JSON body" };
  }

  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    console.warn("Webhook refused: body is not a JSON object");
    return { ok: false, status: 400, error: "Invalid JSON body" };
  }

  return { ok: true, body: body as T };
}
