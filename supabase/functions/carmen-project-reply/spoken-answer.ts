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
/** The most text spoken: aiSpeak sends at most 4,000 characters, and a note takes the rest. */
const MAX_SPOKEN_CHARS = 3_800;
/** Said at the end of a shortened voice note, so the listener knows the rest is in the text. */
const SHORTENED_NOTE = "ההמשך בהודעה הכתובה.";
/** How long speech may take before the text goes without it. */
const SPEAK_TIMEOUT_MS = 30_000;

/** Speaks text as ogg/opus; null when it could not or the signal aborted it. */
export type Speaker = (
  text: string,
  signal: AbortSignal,
  /** The route's voice id (carmen_project_routes.voice); null speaks the default. */
  voice: string | null,
  /** The answer's org, whose pronunciations and speech keys are used. */
  tenantId: string,
) => Promise<Uint8Array | null>;

/**
 * The answer's files with the spoken answer added when the project asked for voice and sent no
 * ogg/opus file of its own. A failure is logged and the files stay as they were.
 */
export async function withSpokenAnswer(
  files: Array<ReplyFile>,
  wanted: {
    voice: boolean;
    content: string;
    tenantId: string;
    speechVoice?: string | null;
  },
  speak: Speaker | undefined,
  store: ProjectFileStore,
  logger: Pick<Console, "error">,
  timeoutMs = SPEAK_TIMEOUT_MS,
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
    const text = spokenText(wanted.content);
    const bytes = await withinDeadline(
      (signal) =>
        speak(text, signal, wanted.speechVoice ?? null, wanted.tenantId),
      timeoutMs,
    );
    if (!bytes) {
      logger.error(
        "[carmen-project-reply] text-to-speech returned nothing or timed out",
      );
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

/**
 * The answer as it is read aloud: without links, WhatsApp/Markdown marks and list bullets or
 * numbers, and a line without its own stop ends as a sentence so the voice pauses there instead
 * of running the lines together. A long answer is
 * cut at the last sentence end before MAX_SPOKEN_CHARS and says the rest is in the text.
 */
export function spokenText(content: string): string {
  const text = content
    .replace(/\r\n?/g, "\n")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/[*_~`#>]/g, "")
    .replace(/^[ \t]*(?:[-•·]|\d{1,2}[.)])[ \t]+/gm, "")
    .replace(/[ \t]+/g, " ")
    .replace(/([^\s.!?:,;])[ \t]*\n/g, "$1.\n")
    .replace(/\n{2,}/g, "\n")
    .trim();
  if (text.length <= MAX_SPOKEN_CHARS) {
    return text;
  }
  const head = text.slice(0, MAX_SPOKEN_CHARS);
  const end = Math.max(
    ...[".", "!", "?", "\n"].map((mark) => head.lastIndexOf(mark)),
  );
  return `${end > 0 ? head.slice(0, end + 1) : head}\n${SHORTENED_NOTE}`;
}

/**
 * The speech, or null when it takes longer than `timeoutMs`: the speaker's request is aborted and
 * the text never waits on it.
 */
async function withinDeadline(
  speech: (signal: AbortSignal) => Promise<Uint8Array | null>,
  timeoutMs: number,
): Promise<Uint8Array | null> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<null>((resolve) => {
    timer = setTimeout(() => {
      controller.abort();
      resolve(null);
    }, timeoutMs);
  });
  try {
    return await Promise.race([speech(controller.signal), timeout]);
  } finally {
    clearTimeout(timer);
  }
}
