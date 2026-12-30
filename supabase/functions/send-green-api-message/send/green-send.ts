// send-green-api-message: the Green API sendMessage call.
import { fetchGreenApi } from "../../_shared/green-api/fetch.ts";
import { greenLinkPreview } from "../../_shared/whatsapp/link-preview.ts";
import type { GreenLine } from "../line/choose-line.ts";

export type GreenResult = { idMessage?: string; [key: string]: unknown };

/** Sends the text (quoting a message when given); throws on Green's error. */
export async function sendGreenMessage(
  green: GreenLine,
  chatId: string,
  message: unknown,
  quotedMessageId: unknown,
): Promise<GreenResult> {
  const url = `https://api.green-api.com/waInstance${green.instanceId}/sendMessage/${green.apiToken}`;
  const payload: Record<string, unknown> = {
    chatId,
    message,
    ...greenLinkPreview(message),
  };
  if (quotedMessageId) {
    payload.quotedMessageId = quotedMessageId;
  }
  const response = await fetchGreenApi(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const result = await response.json();
  if (!response.ok) {
    throw new Error(`Green API error: ${JSON.stringify(result)}`);
  }
  return result;
}
