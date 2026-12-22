import { MAX_MESSAGE_CHARS } from "./limits.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LINK = /https?:|www\.|[<>]/i;

/** One visitor turn as the site's chat window sends it. */
export interface ChatTurn {
  sessionId: string | null;
  message: string;
  page: string;
}

/** A usable turn, a bot's (answered with a fake reply), or one to refuse. */
export type TurnCheck =
  | { ok: true; turn: ChatTurn }
  | { ok: false; reason: "invalid" | "too_long" }
  | { ok: false; reason: "spam"; spam: "honeypot" | "link" };

/**
 * Reads a request body: `message` (required), `session_id` from the previous answer, `page` (a
 * site path) and `website`, a hidden field only bots fill.
 */
export function checkTurn(body: unknown): TurnCheck {
  const raw =
    body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const message = typeof raw.message === "string" ? raw.message.trim() : "";
  if (typeof raw.website === "string" && raw.website.trim()) {
    return { ok: false, reason: "spam", spam: "honeypot" };
  }
  if (!message) {
    return { ok: false, reason: "invalid" };
  }
  if (message.length > MAX_MESSAGE_CHARS) {
    return { ok: false, reason: "too_long" };
  }
  if (LINK.test(message)) {
    return { ok: false, reason: "spam", spam: "link" };
  }
  const sessionId =
    typeof raw.session_id === "string" && UUID.test(raw.session_id)
      ? raw.session_id
      : null;
  const page =
    typeof raw.page === "string" && raw.page.startsWith("/")
      ? raw.page.slice(0, 200)
      : "/";
  return { ok: true, turn: { sessionId, message, page } };
}

/**
 * The visitor's IP for rate limiting: Cloudflare's header first (the edge sets it, so a visitor
 * cannot forge it), then the first forwarded hop.
 */
export function visitorIp(request: Request): string {
  return (
    request.headers.get("cf-connecting-ip") ??
    request.headers.get("x-forwarded-for")?.split(",")[0].trim() ??
    request.headers.get("x-real-ip") ??
    "unknown"
  );
}

/**
 * HMAC-SHA-256 hex of the IP, keyed by a server secret: the limits need to tell visitors apart,
 * and without the key a stored hash cannot be matched back to an address.
 */
export async function hashIp(ip: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const digest = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(`site-chat:${ip}`),
  );
  return Array.from(new Uint8Array(digest), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}
