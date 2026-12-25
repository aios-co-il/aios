/**
 * What send_message sends on the line, after index.ts checked the caller, the line and Staging:
 * its text, or one file by its link. A file must already be in this project's own storage, so the
 * gateway is never sent to another address; the caller copies it there first
 * (_shared/project-routes/files-to-send.ts).
 */
import { publicApiUrl } from "../_shared/public-api/url.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import { deliverManusMedia } from "../send-manus-wa-file/gateway.ts";
import { type SendLine, sendLineText } from "./send-text.ts";

/** One file as the call names it (unvalidated). */
type FileFields = { url?: unknown; mimeType?: unknown; filename?: unknown };

/** Sends the text, or the file when the call names one, and answers with where it went. */
export async function sendLineMessage(
  db: Pick<DbClient, "from">,
  line: SendLine,
  send: { to: string; message?: string; file?: unknown },
  headers: Record<string, string>,
): Promise<Response> {
  const { to, message = "", file } = send;
  if (!file) {
    return await sendLineText(db, line, { to, message }, headers);
  }
  if (message) {
    return Response.json(
      { success: false, error: "send the message and the file separately" },
      { status: 400, headers },
    );
  }
  const { url, mimeType, filename } = file as FileFields;
  if (typeof url !== "string" || !inOwnStorage(url)) {
    return Response.json(
      { success: false, error: "file.url must be a link to AIOS storage" },
      { status: 400, headers },
    );
  }
  const type = typeof mimeType === "string" ? mimeType : "";
  const outcome = await deliverManusMedia(fetch, {
    gatewayUrl: line.base,
    instanceId: line.instanceId,
    apiKey: line.apiKey,
    to,
    isGroup: to.endsWith("@g.us"),
    media: {
      url,
      isImage: type.startsWith("image/"),
      mimeType: type || "application/octet-stream",
      filename: typeof filename === "string" ? filename : null,
    },
    caption: "",
    captionFallback: false,
  });
  if (outcome.status === "sent") {
    return Response.json({ success: true, sentTo: to }, { headers });
  }
  console.error("[manage-manus-wa] file", outcome.status, outcome.detail);
  // On a timeout the file may have arrived: 202, so nobody sends it again.
  return outcome.status === "unknown"
    ? Response.json(
        { success: false, delivered: "unknown" },
        { status: 202, headers },
      )
    : Response.json(
        { success: false, error: "the line did not send the file" },
        { status: 502, headers },
      );
}

/** Whether the link is a signed one to this project's own storage. */
function inOwnStorage(url: string): boolean {
  const own = (Deno.env.get("SUPABASE_URL") ?? "").replace(/\/+$/, "");
  return [own, publicApiUrl()].some(
    (base) => base && url.startsWith(`${base}/storage/v1/object/sign/`),
  );
}
