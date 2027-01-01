/**
 * A project's answer to the work a WhatsApp group asked for: saved in the owner's conversation,
 * then sent to the group as text when the check finds nothing private, or else to the owner.
 */
import { projectFileStore } from "../../_shared/project-routes/files.ts";
import { projectHeader } from "../../_shared/project-routes/prefix.ts";
import type { DbClient } from "../../_shared/supabase-clients.ts";
import { markReplied, saveAnswer } from "../answer-store.ts";
import { keepReplyFiles, withLinks } from "../files.ts";
import type { ProjectReplyDeps } from "../handler.ts";
import type { ProjectRequest, ReplyBody } from "../request.ts";
import { answerOnWhatsApp } from "../whatsapp-answer.ts";
import { withheldFromGroup } from "./check.ts";
import { tellOwnerWithheld } from "./withheld.ts";

/** Saves the answer and delivers it to the group or its owner; returns the response's body. */
export async function answerGroupWork(
  sb: DbClient,
  deps: ProjectReplyDeps,
  request: ProjectRequest,
  body: ReplyBody,
  logger: Pick<Console, "error">,
): Promise<{
  ok: true;
  message_id: string;
  whatsapp: "sent" | "failed" | "none" | "withheld";
}> {
  const text = `${projectHeader(request.label, request.emoji)}\n${body.content}`;
  const files = await keepReplyFiles(
    (deps.fileStore ?? projectFileStore)(sb),
    request.tenant_id,
    body.files,
    deps.fetcher,
  );
  const messageId = await saveAnswer(
    sb,
    request,
    withLinks(
      text,
      files.filter((file) => !file.kept),
    ),
    files.flatMap((file) => (file.kept ? [file.attachment] : [])),
  );
  const reason = await withheldFromGroup(sb, request, body, deps.judge);
  if (reason) {
    await tellOwnerWithheld(
      sb,
      deps.sendWhatsApp,
      request,
      withLinks(text, files),
      reason,
    );
  }
  const whatsapp = reason
    ? "withheld"
    : await answerOnWhatsApp(sb, deps.sendWhatsApp, request, text, logger);
  await markReplied(sb, request, logger);
  return { ok: true, message_id: messageId, whatsapp };
}
