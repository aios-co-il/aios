// The upload to Green API's sendFileByUpload, bounded by the upstream timeout.
import { fetchGreenApi } from "../../_shared/green-api/fetch.ts";
import { MAX_LINE_WAIT_MS } from "../../_shared/line-pacing/limits.ts";
import {
  GREEN_API_UPSTREAM_TIMEOUT_MS,
  withTimeout,
} from "../../_shared/send-green-api-file-chat-resolve.mjs";
import type { Json } from "../../_shared/database.types.ts";
import { lineSetting } from "../../_shared/report-sender/line-access.ts";
import type { SenderLine } from "../../_shared/report-sender/line-store.ts";
import type { BufferedFile } from "../request/read-upload.ts";
import { greenUploadForm } from "./upload-form.ts";

/** The upstream limit, after the wait for the line's turn. */
const SEND_TIMEOUT_MS = MAX_LINE_WAIT_MS + GREEN_API_UPSTREAM_TIMEOUT_MS;

/** Green API's answer to an accepted upload. */
export type GreenAnswer = {
  [key: string]: Json | undefined;
  idMessage?: string;
};

/**
 * Uploads the file to the chat from the line; throws on a refusal, and with a
 * "timeout" message when Green API does not answer in time.
 */
export async function uploadGreenFile(
  line: SenderLine,
  chatId: string,
  file: BufferedFile,
  caption: string,
): Promise<GreenAnswer> {
  const instanceId = lineSetting(line.settings, "instance_id");
  const endpoint = `https://api.green-api.com/waInstance${instanceId}/sendFileByUpload/${line.api_key}`;
  const form = greenUploadForm({
    chatId,
    file: new Blob([file.bytes], { type: file.type }),
    fileName: file.name,
    caption,
  });
  const response = await postBounded(endpoint, form);
  const answer = await response.json();
  if (!response.ok) {
    throw new Error(`Green API error: ${JSON.stringify(answer)}`);
  }
  return answer;
}

/** The POST, aborted or raced against the upstream timeout. */
async function postBounded(
  endpoint: string,
  body: FormData,
): Promise<Response> {
  const signal = timeoutSignal();
  try {
    if (signal) {
      return await fetchGreenApi(endpoint, { method: "POST", body, signal });
    }
    // Without AbortSignal.timeout the race still bounds the wait.
    return await withTimeout(
      fetchGreenApi(endpoint, { method: "POST", body }),
      SEND_TIMEOUT_MS,
      "green_api_upstream",
    );
  } catch (err) {
    const name = err instanceof Error ? err.name : "";
    const msg = err instanceof Error ? err.message : String(err);
    if (
      name === "TimeoutError" ||
      name === "AbortError" ||
      msg.includes("timeout")
    ) {
      throw new Error(`Green API timeout after ${SEND_TIMEOUT_MS}ms`);
    }
    throw err;
  }
}

/** AbortSignal.timeout for the upstream limit, where the runtime has it. */
function timeoutSignal(): AbortSignal | undefined {
  try {
    if (
      typeof AbortSignal !== "undefined" &&
      typeof AbortSignal.timeout === "function"
    ) {
      return AbortSignal.timeout(SEND_TIMEOUT_MS);
    }
  } catch {
    // Fall back to the race.
  }
  return undefined;
}
