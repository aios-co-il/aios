// Green API's sendFileByUrl: Green API fetches the file itself, so the
// function never downloads a URL a caller names.
import { fetchGreenApi } from "../../_shared/green-api/fetch.ts";
import { MAX_LINE_WAIT_MS } from "../../_shared/line-pacing/limits.ts";
import { lineSetting } from "../../_shared/report-sender/line-access.ts";
import type { SenderLine } from "../../_shared/report-sender/line-store.ts";
import type { UrlFile } from "../request/url-send-body.ts";
import type { GreenAnswer } from "./green-upload.ts";

/** 30 seconds for Green API, after the wait for the line's turn. */
const SEND_TIMEOUT_MS = MAX_LINE_WAIT_MS + 30_000;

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
  const response = await fetchGreenApi(
    endpoint,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chatId,
        urlFile: file.url,
        fileName: file.name,
        ...(caption ? { caption } : {}),
      }),
      signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
    },
    fetchImpl,
  );
  // A body cut off by the timeout is unconfirmed, not refused: rethrow it.
  const answer = await response.json().catch((error: unknown) => {
    if (isTimeout(error)) {
      throw error;
    }
    return {};
  });
  if (!response.ok || !answer.idMessage) {
    throw new Error(`Green API error: ${JSON.stringify(answer)}`);
  }
  return answer;
}

/** The fetch, or its body, was aborted by the send timeout. */
export function isTimeout(error: unknown): boolean {
  return (
    error instanceof Error &&
    (error.name === "TimeoutError" || error.name === "AbortError")
  );
}
