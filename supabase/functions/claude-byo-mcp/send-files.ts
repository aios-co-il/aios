import {
  filesReport,
  type KeptFile,
} from "../_shared/project-routes/files-to-send.ts";
import { postManusWaFile } from "../_shared/whatsapp/manus-send.ts";
import type { Ctx } from "./store.ts";
import type { ReplyTarget } from "./voice-answer.ts";

/** Sends the files to the request's own chat in order, and says which were not confirmed. */
export async function sendFiles(
  ctx: Ctx,
  target: ReplyTarget,
  files: Array<KeptFile>,
): Promise<Record<string, unknown>> {
  const unsent: Array<string> = [];
  for (const { attachment, mime } of files) {
    const outcome = await postManusWaFile("staff_alert", {
      integrationId: target.integration_id,
      tenantId: ctx.tenantId,
      phoneNumber: target.chat_phone,
      senderUserId: ctx.userId,
      fileUrl: attachment.url,
      mimeType: mime,
      filename: attachment.name,
    });
    if (!outcome.sent) {
      console.error(
        `[claude-byo-mcp] whatsapp reply file not sent: ${outcome.status} ${outcome.error ?? ""}`,
      );
      unsent.push(attachment.name);
    }
  }
  return filesReport(files.length, unsent);
}
