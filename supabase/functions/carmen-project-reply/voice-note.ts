/**
 * A project's recorded answer as a real WhatsApp voice note (aios#1671): the first ogg/opus file
 * it sent goes to the chat that asked, from a link signed for minutes, so nothing public stays.
 */
import type { DbClient } from "../_shared/supabase-clients.ts";
import type { ProjectFileStore } from "../_shared/project-routes/files.ts";
import type { ProjectReplyDeps } from "./handler.ts";
import type { ProjectRequest } from "./request.ts";
import { isVoiceNoteMime, type ReplyFile } from "./files.ts";

/** How long the link a voice note is fetched from works: the gateway fetches it at once. */
const VOICE_LINK_SECONDS = 10 * 60;

/**
 * The answer's first ogg/opus file sent to the chat as a voice note (aios#1671), through a link
 * signed for VOICE_LINK_SECONDS: the gateway fetches it at once, and nothing public remains.
 * Returns that file whether or not it went out, so its link stays out of the text: a voice note
 * that failed leaves a text-only answer, never a file link (David, 11.12). Null without one.
 */
export async function sendVoiceNote(
  sb: DbClient,
  deps: Pick<ProjectReplyDeps, "sendWhatsAppVoice">,
  store: ProjectFileStore,
  request: ProjectRequest,
  files: ReadonlyArray<ReplyFile>,
  logger: Pick<Console, "error">,
): Promise<ReplyFile | null> {
  const target = request.reply_whatsapp;
  const audio = files.find(
    (file) => file.kept && file.path && isVoiceNoteMime(file.mime),
  );
  if (!audio?.kept) {
    return null;
  }
  if (!target || !deps.sendWhatsAppVoice) {
    return audio;
  }
  try {
    const url = await store.sign(audio.path, VOICE_LINK_SECONDS);
    if (await deps.sendWhatsAppVoice(sb, target, url)) {
      return audio;
    }
    logger.error(
      `[carmen-project-reply] voice note for ${request.id} not sent; the answer goes as text only`,
    );
  } catch (error) {
    logger.error(
      `[carmen-project-reply] voice note for ${request.id} failed; the answer goes as text only:`,
      error instanceof Error ? error.message : String(error),
    );
  }
  return audio;
}
