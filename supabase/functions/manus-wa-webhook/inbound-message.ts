/**
 * A private Manus WhatsApp message's own handle (aios#1624): the text it quotes, and a reaction
 * sent through the Manus gateway with the receiving line's own API key. Needs a gateway that
 * forwards quotedBody and serves send/reaction (aios-co-il/wa-gateway); an older one refuses
 * the reaction, and the caller then answers in text as before.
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
};

/** The message's handle; it cannot react when the payload does not name it, or in a group. */
export function manusInbound(
  payload: ManusInboundFields,
  apiKey: string | null | undefined,
  fetcher: typeof fetch = fetch,
  gatewayUrl: string = MANUS_GATEWAY_URL,
): InboundHandle {
  const instanceId = textOf(payload.instanceId);
  const messageId = textOf(payload.messageId) || textOf(payload.id);
  const chatId = textOf(payload.chatId);
  const named = apiKey && instanceId && messageId && chatId;
  const react =
    named && !chatId.endsWith("@g.us")
      ? (emoji: string) =>
          sendReaction(fetcher, {
            gatewayUrl,
            apiKey,
            instanceId,
            chatId,
            messageId,
            emoji,
          })
      : null;
  return inboundHandle(textOf(payload.quotedBody) || null, react);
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
          }),
          signal: AbortSignal.timeout(REACTION_TIMEOUT_MS),
        },
      );
      await response.body?.cancel();
      if (!response.ok) {
        console.warn(`[manus-wa] reaction refused: ${response.status}`);
      }
      return response.ok;
    } catch (error) {
      console.warn(
        `[manus-wa] reaction ${r.emoji} attempt ${attempt} failed: ${error instanceof Error ? error.name : "error"}`,
      );
    }
  }
  return false;
}

/** A string field's trimmed text, or "" for anything else. */
function textOf(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}
