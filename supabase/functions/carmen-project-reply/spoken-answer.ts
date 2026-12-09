/**
 * A project's answer spoken on the server (claude_project_reply with p_voice): the project sends
 * text only, this function speaks it as ogg/opus, keeps the file in the private project-files
 * folder like any other reply file, and voice-note.ts sends it to the chat as a voice note.
 */
import {
  type ProjectFileStore,
  shareFile,
} from "../_shared/project-routes/files.ts";
import {
  isVoiceNoteMime,
  REPLY_FILE_LINK_SECONDS,
  type ReplyFile,
} from "./files.ts";

/** The name the spoken file shows under the answer. */
const SPOKEN_FILE_NAME = "תשובה-קולית.ogg";

/** Speaks text as ogg/opus; null when it could not. */
export type Speaker = (text: string) => Promise<Uint8Array | null>;

/**
 * The answer's files with the spoken answer added when the project asked for voice and sent no
 * ogg/opus file of its own. A failure is logged and the files stay as they were.
 */
export async function withSpokenAnswer(
  files: Array<ReplyFile>,
  wanted: { voice: boolean; content: string; tenantId: string },
  speak: Speaker | undefined,
  store: ProjectFileStore,
  logger: Pick<Console, "error">,
): Promise<Array<ReplyFile>> {
  const hasVoice = files.some(
    (file) => file.kept && isVoiceNoteMime(file.mime),
  );
  if (!wanted.voice || hasVoice) {
    return files;
  }
  if (!speak) {
    logger.error("[carmen-project-reply] voice asked but no speaker is set");
    return files;
  }
  try {
    const bytes = await speak(spokenText(wanted.content));
    if (!bytes) {
      logger.error("[carmen-project-reply] text-to-speech returned nothing");
      return files;
    }
    const mime = "audio/ogg";
    const shared = await shareFile(
      store,
      wanted.tenantId,
      { bytes, mime, name: SPOKEN_FILE_NAME },
      REPLY_FILE_LINK_SECONDS,
    );
    return [
      ...files,
      {
        kept: true,
        mime,
        path: shared.path ?? "",
        attachment: {
          name: SPOKEN_FILE_NAME,
          url: shared.url,
          type: "file",
          size: bytes.length,
        },
      },
    ];
  } catch (error) {
    logger.error(
      "[carmen-project-reply] spoken answer failed:",
      error instanceof Error ? error.message : String(error),
    );
    return files;
  }
}

/** The answer as it is read aloud: without links and WhatsApp/Markdown marks. */
export function spokenText(content: string): string {
  return content
    .replace(/https?:\/\/\S+/g, "")
    .replace(/[*_~`#>]/g, "")
    .replace(/[ \t]+/g, " ")
    .trim();
}
