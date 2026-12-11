/**
 * Meta's subscription handshake. With a verify token configured it must
 * match; without one any subscribe handshake is accepted (legacy).
 */
export function verifySubscription(
  url: URL,
  verifyToken: string | undefined,
): Response {
  const mode = url.searchParams.get("hub.mode");
  const token = url.searchParams.get("hub.verify_token");
  const challenge = url.searchParams.get("hub.challenge");

  if (mode === "subscribe" && challenge) {
    if (verifyToken && token !== verifyToken) {
      return new Response("Forbidden", { status: 403 });
    }
    return new Response(challenge, {
      status: 200,
      headers: { "Content-Type": "text/plain" },
    });
  }

  return new Response("Forbidden", { status: 403 });
}
