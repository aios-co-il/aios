// Sends one notice text to many chats on a Green API line, counting the
// sends that worked and keeping each failure as "<label>: <reason>".
import { fetchGreenApi } from "../../_shared/green-api/fetch.ts";
import { greenLinkPreview } from "../../_shared/whatsapp/link-preview.ts";
import { messageOf } from "../respond.ts";
import type { GreenLine } from "./green-line.ts";

export type GreenSender = {
  send(chatId: string, label: string): Promise<void>;
  sent(): number;
  errors(): Array<string>;
};

/** A sender of `text` on `line`; a failed send never throws. */
export function greenSender(line: GreenLine, text: string): GreenSender {
  let sentCount = 0;
  const errors: Array<string> = [];
  return {
    async send(chatId, label) {
      try {
        const response = await fetchGreenApi(
          `https://api.green-api.com/waInstance${line.instanceId}/sendMessage/${line.apiToken}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              chatId,
              message: text,
              ...greenLinkPreview(text),
            }),
          },
        );
        if (response.ok) {
          sentCount++;
          return;
        }
        const errText = await response.text();
        console.error(`❌ Failed ${label}: ${errText}`);
        errors.push(`${label}: ${errText}`);
      } catch (err) {
        console.error(`❌ Error ${label}:`, err);
        errors.push(`${label}: ${messageOf(err)}`);
      }
    },
    sent: () => sentCount,
    errors: () => errors,
  };
}
