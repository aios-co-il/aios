// Green API's sendFileByUrl: Green API fetches the file itself, so the
// function never downloads a URL a caller names.
import { lineSetting } from "../../_shared/report-sender/line-access.ts";
import type { SenderLine } from "../../_shared/report-sender/line-store.ts";
import type { UrlFile } from "../request/url-send-body.ts";
import type { GreenAnswer } from "./green-upload.ts";

const SEND_TIMEOUT_MS = 30_000;

/** Sends the file from the line to the chat; throws on a refusal. */
export async function sendGreenFileByUrl(
  line: SenderLine,
  chatId: string,
  file: UrlFile,
  caption: string,
  fetchImpl: typeof fetch = fetch,
): Promise<GreenAnswer> {
  const instanceId = lineSetting(line.settings, "instance_id");
  const endpoint = `https://api.green-api.com/waInstance${instanceId}/sendFileByUrl/${line.api_key}`;
  const response = await fetchImpl(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chatId,
      urlFile: file.url,
      fileName: file.name,
      ...(caption ? { caption } : {}),
    }),
    signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
  });
  const answer = await response.json().catch(() => ({}));
  if (!response.ok || !answer.idMessage) {
    throw new Error(`Green API error: ${JSON.stringify(answer)}`);
  }
  return answer;
}
