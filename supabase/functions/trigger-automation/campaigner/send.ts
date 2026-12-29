import { fetchGreenApi } from "../../_shared/green-api/fetch.ts";
import { sendManusText } from "../../_shared/wa-gateway/send-text.ts";
import { greenLinkPreview } from "../../_shared/whatsapp/link-preview.ts";
import type { CampaignerSender } from "./sender.ts";

/** Sends the text through Manus or Green API; a failed send throws its response. */
export async function sendCampaignerMessage(
  sender: CampaignerSender,
  chatId: string,
  message: string,
): Promise<any> {
  const { integration, idInstance, apiTokenInstance } = sender;
  let sendResult: any;
  if (sender.providerType === "manus_wa") {
    const sendResponse = await sendManusText(
      {
        settings: integration?.settings,
        instanceId: idInstance,
        apiKey: apiTokenInstance,
        integrationId: integration?.id,
      },
      chatId,
      message,
    );
    sendResult = await sendResponse.json().catch(() => ({}));
    if (!sendResponse.ok || sendResult?.success === false) {
      throw new Error(
        `שגיאה בשליחת הודעה (Manus): ${JSON.stringify(sendResult)}`,
      );
    }
  } else {
    const greenApiUrl = `https://api.green-api.com/waInstance${idInstance}/sendMessage/${apiTokenInstance}`;
    const sendResponse = await fetchGreenApi(greenApiUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chatId, message, ...greenLinkPreview(message) }),
    });
    sendResult = await sendResponse.json();
    if (!sendResponse.ok) {
      throw new Error(`שגיאה בשליחת הודעה: ${JSON.stringify(sendResult)}`);
    }
  }
  return sendResult;
}
