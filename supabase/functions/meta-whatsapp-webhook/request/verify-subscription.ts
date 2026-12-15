// Meta verifies the webhook URL with a GET that must echo hub.challenge when
// hub.verify_token matches META_WHATSAPP_WEBHOOK_VERIFY_TOKEN.

/** The challenge echo, or 403. */
export function verifySubscription(
  request: Request,
  verifyToken: string,
): Response {
  const url = new URL(request.url);
  const mode = url.searchParams.get("hub.mode");
  const token = url.searchParams.get("hub.verify_token");
  const challenge = url.searchParams.get("hub.challenge");
  if (
    verifyToken &&
    mode === "subscribe" &&
    token === verifyToken &&
    challenge
  ) {
    return new Response(challenge, {
      status: 200,
      headers: { "Content-Type": "text/plain" },
    });
  }
  return new Response("Forbidden", { status: 403 });
}
