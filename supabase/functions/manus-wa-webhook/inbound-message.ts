/**
 * A Manus WhatsApp message's own handle (aios#1624): the text it quotes, and a reaction sent
 * through the Manus gateway with the receiving line's own API key. Needs a gateway that
 * forwards quotedBody and serves send/reaction (aios-co-il/wa-gateway); an older one refuses
 * the reaction, and the caller then answers in text as before. A group message's reaction also
 * names its author (`participant`), and counts only when the gateway echoes it back: a gateway
 * that ignores the author answers 200 but reacts nowhere.
 */
import { MANUS_GATEWAY_URL } from "../send-manus-wa-file/gateway.ts";
import {
  type InboundHandle,
  inboundHandle,
} from "../_shared/project-routes/inbound.ts";

// The webhook reads the message's picture with the rest of it.
export { manusPicture } from "./inbound-picture.ts";
// ...and the gateway of the line that received it.
export { lineGatewayUrl as gatewayOf } from "../_shared/wa-gateway/line-gateway-url.ts";
import { webhookLineGateway } from "./line-gateway-inbound.ts";

/** Gateway base for outbound webhook calls, or null when settings.gateway_url is disallowed. */
export function inboundLineGateway(
  settings: unknown,
  integrationId: string,
): string | null {
  return webhookLineGateway(settings, integrationId).gateway;
}

/** A reaction is only worth sending now: past this, give up and answer in text. */
const REACTION_TIMEOUT_MS = 4_000;
/** A gateway that timed out or dropped the call gets one more try; a refusal gets none. */
const REACTION_ATTEMPTS = 2;

/** The parts of a Manus payload this module reads; the gateway's shape varies. */
type ManusInboundFields = {
  instanceId?: unknown;
  messageId?: unknown;
  id?: unknown;
  chatId?: unknown;
  quotedBody?: unknown;
  /** Where a group message's id may arrive; the gateway's field varies. */
  from?: unknown;
  to?: unknown;
  groupId?: unknown;
  /** A group message's author, as its key names it. */
  participant?: unknown;
  author?: unknown;
  /** The author's LID or phone as bare digits: how the AIOS gateway names a group author. */
  senderLid?: unknown;
  senderPhone?: unknown;
};

/**
 * The message's handle; it cannot react when the payload does not name it, or in a group
 * whose message names no author.
 */
export function manusInbound(
  payload: ManusInboundFields,
  apiKey: string | null | undefined,
  fetcher: typeof fetch = fetch,
  gatewayUrl: string | null = MANUS_GATEWAY_URL,
): InboundHandle {
  const instanceId = textOf(payload.instanceId);
  const messageId = textOf(payload.messageId) || textOf(payload.id);
  const group = groupChatOf(payload);
  const chatId = group || textOf(payload.chatId);
  const participant = group ? groupAuthorOf(payload) : null;
  const named = apiKey && instanceId && messageId && chatId;
  const react =
    gatewayUrl && named && (!group || participant)
      ? (emoji: string) =>
          sendReaction(fetcher, {
            gatewayUrl,
            apiKey,
            instanceId,
            chatId,
            messageId,
            emoji,
            participant,
          })
      : null;
  return inboundHandle(textOf(payload.quotedBody) || null, react);
}

/** The group the message was written in, or "" for a private chat. */
function groupChatOf(payload: ManusInboundFields): string {
  return (
    [payload.chatId, payload.from, payload.to, payload.groupId]
      .map(textOf)
      .find((value) => value.endsWith("@g.us")) ?? ""
  );
}

/**
 * A group message's author JID, as its key names it; null when none does. The AIOS gateway
 * sends only the author's bare LID or phone digits, so those become the JID its key holds:
 * the LID when the group addresses its members by LID, else the phone.
 */
export function groupAuthorOf(payload: ManusInboundFields): string | null {
  const named = [payload.participant, payload.author, payload.senderLid]
    .map(textOf)
    .find((value) => value.includes("@") && !value.endsWith("@g.us"));
  if (named) {
    return named;
  }
  const lid = digitsOf(payload.senderLid);
  if (lid) {
    return `${lid}@lid`;
  }
  const phone = digitsOf(payload.senderPhone);
  return phone ? `${phone}@s.whatsapp.net` : null;
}

/** A field that is only digits, as the gateway writes an author's LID or phone; "" otherwise. */
function digitsOf(value: unknown): string {
  const text = textOf(value);
  return /^\d{5,20}$/.test(text) ? text : "";
}

/** One reaction, retried once after a timeout or a dropped call; logged and false on failure, never thrown. */
async function sendReaction(
  fetcher: typeof fetch,
  r: {
    gatewayUrl: string;
    apiKey: string;
    instanceId: string;
    chatId: string;
    messageId: string;
    emoji: string;
    /** A group message's author; the gateway must echo it for the reaction to count. */
    participant: string | null;
  },
): Promise<boolean> {
  for (let attempt = 1; attempt <= REACTION_ATTEMPTS; attempt++) {
    try {
      const response = await fetcher(
        `${r.gatewayUrl}/api/v1/instances/${encodeURIComponent(r.instanceId)}/send/reaction`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Api-Key": r.apiKey,
          },
          body: JSON.stringify({
            to: r.chatId,
            messageId: r.messageId,
            emoji: r.emoji,
            ...(r.participant ? { participant: r.participant } : {}),
          }),
          signal: AbortSignal.timeout(REACTION_TIMEOUT_MS),
        },
      );
      if (!response.ok) {
        await response.body?.cancel();
        console.warn(`[manus-wa] reaction refused: ${response.status}`);
        return false;
      }
      if (!r.participant) {
        await response.body?.cancel();
        return true;
      }
      return await echoesParticipant(response, r.participant);
    } catch (error) {
      console.warn(
        `[manus-wa] reaction ${r.emoji} attempt ${attempt} failed: ${error instanceof Error ? error.name : "error"}`,
      );
    }
  }
  return false;
}

/** Whether the gateway's answer names the group author it reacted for. */
async function echoesParticipant(
  response: Response,
  participant: string,
): Promise<boolean> {
  const body: unknown = await response.json().catch(() => null);
  const echoed =
    body && typeof body === "object"
      ? textOf((body as { participant?: unknown }).participant)
      : "";
  if (echoed !== participant) {
    console.warn("[manus-wa] gateway ignored the group reaction's author");
    return false;
  }
  return true;
}

/** A string field's trimmed text, or "" for anything else. */
function textOf(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}
