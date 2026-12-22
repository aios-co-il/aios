import { fetchGreenApi } from "../../_shared/green-api/fetch.ts";
import { resolveLineGatewayBase } from "../../_shared/wa-gateway/line-gateway-resolve.ts";
import { replaceTemplateVariables } from "../template-variables.ts";
import type { SingleSender } from "./single-sender.ts";

/** What one send needs: the line, the chat, the text and the step's media. */
export type SingleSend = {
  sender: SingleSender;
  chatId: string;
  message: string;
  config: any;
  /** The run's variables for the media URL: payload and contact row. */
  vars: Record<string, unknown>;
  tenantSlug: string | undefined;
};

/** The provider's answer to the text, and to the media when one was sent. */
export type SingleSendResult = { sendResult: any; mediaResult: any };

/**
 * The Manus line's gateway base; throws `line_gateway_refused` when its
 * settings.gateway_url is unusable. `lineGatewayUrl` already logs the refusal.
 */
export function manusGatewayBase(sender: SingleSender): string {
  const gateway = resolveLineGatewayBase(sender.integration?.settings, {
    integrationId: sender.integration?.id,
  });
  if (!gateway.ok) {
    throw new Error(`line_gateway_refused: ${JSON.stringify(gateway.body)}`);
  }
  return gateway.base;
}

/** Sends the text, then any file or image, through Manus or Green API. */
export function sendSingleMessage(send: SingleSend): Promise<SingleSendResult> {
  return send.sender.providerType === "manus_wa"
    ? sendThroughManus(send)
    : sendThroughGreenApi(send);
}

/** The media URL with the run's variables filled in. */
function resolvedMediaUrl(send: SingleSend): string {
  return replaceTemplateVariables(
    send.config.media_url,
    { ...send.vars },
    send.tenantSlug,
  );
}

/** Manus gateway: a group or private text, then an image or file captioned with it. */
async function sendThroughManus(send: SingleSend): Promise<SingleSendResult> {
  const { sender, chatId, message, config } = send;
  const { idInstance, apiTokenInstance } = sender;
  const isGroup = chatId.includes("@g.us");
  const manusRecipient = isGroup ? chatId : chatId.replace(/[^0-9]/g, "");
  const manusBase = manusGatewayBase(sender);
  const post = (endpoint: string, payload: Record<string, unknown>) =>
    fetch(`${manusBase}/api/v1/instances/${idInstance}/${endpoint}`, {
      method: "POST",
      headers: {
        "X-Api-Key": apiTokenInstance,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

  const sendResponse = await post(
    isGroup ? "send/group" : "send/text",
    isGroup
      ? { groupId: manusRecipient, body: message }
      : { to: manusRecipient, body: message },
  );
  const sendResult = await sendResponse.json().catch(() => ({}));
  if (!sendResponse.ok || sendResult?.success === false) {
    throw new Error(
      `שגיאה בשליחת הודעה (Manus): ${JSON.stringify(sendResult)}`,
    );
  }

  let mediaResult = null;
  const mediaType = config.media_type;
  if (config.media_url && (mediaType === "file" || mediaType === "image")) {
    const mediaUrl = resolvedMediaUrl(send);
    const isImage = mediaType === "image";
    const payload: Record<string, unknown> = {
      to: manusRecipient,
      caption: message,
    };
    if (isImage) {
      payload.imageUrl = mediaUrl;
    } else {
      payload.fileUrl = mediaUrl;
      payload.mimeType = config.media_mime_type || "application/octet-stream";
      payload.filename =
        config.media_filename ||
        mediaUrl.split("/").pop()?.split("?")[0] ||
        "file";
    }
    const mr = await post(isImage ? "send/image" : "send/file", payload);
    mediaResult = await mr.json().catch(() => ({}));
  }
  return { sendResult, mediaResult };
}

/** Green API: the text (with a link preview for link steps), then any file by URL. */
async function sendThroughGreenApi(
  send: SingleSend,
): Promise<SingleSendResult> {
  const { sender, chatId, message, config } = send;
  const { idInstance, apiTokenInstance } = sender;
  const greenApiUrl = `https://api.green-api.com/waInstance${idInstance}/sendMessage/${apiTokenInstance}`;
  const sendResponse = await fetchGreenApi(greenApiUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chatId,
      message,
      linkPreview: config.media_type === "link",
    }),
  });
  const sendResult = await sendResponse.json();
  if (!sendResponse.ok) {
    throw new Error(`שגיאה בשליחת הודעה: ${JSON.stringify(sendResult)}`);
  }

  let mediaResult = null;
  if (config.media_url && config.media_type === "file") {
    const mediaUrl = resolvedMediaUrl(send);
    const fileName =
      config.media_filename ||
      mediaUrl.split("/").pop()?.split("?")[0] ||
      "file";
    const fileApiUrl = `https://api.green-api.com/waInstance${idInstance}/sendFileByUrl/${apiTokenInstance}`;
    const fileResponse = await fetchGreenApi(fileApiUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chatId,
        urlFile: mediaUrl,
        fileName,
        caption: message,
      }),
    });
    mediaResult = await fileResponse.json();
  }
  return { sendResult, mediaResult };
}
