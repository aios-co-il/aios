/** What an org's own Claude is asked: the person's words, and how to see a picture sent with them. */
import type { InboundPicture } from "../carmen/whatsapp-picture/turn.ts";
import { projectFileStore } from "../project-routes/files.ts";
import { isVoiceNoteText } from "../project-routes/match.ts";
import type { DbClient } from "../supabase-clients.ts";
import { keepInboundPicture } from "./own-files.ts";

/** The connector's tool that shows Claude a picture. */
export const VIEW_PICTURE_TOOL = "view_whatsapp_picture";

/** The text a line without a caption gives a picture. */
const NO_CAPTION = "[מדיה]";

/** What the person wrote: empty for a picture without a caption. */
export function writtenText(msg: {
  messageText: string;
  picture?: InboundPicture | null;
}): string {
  const text = msg.messageText.trim();
  return msg.picture && text === NO_CAPTION ? "" : text;
}

/**
 * The person's words, marked when they are a transcript that may hold misheard ones. A picture is
 * kept in the folder of the member whose Claude it is, and named before the words.
 */
export async function firedText(
  sb: DbClient,
  owner: { tenantId: string; userId: string | null },
  msg: { messageText: string; picture?: InboundPicture | null },
  message: string,
): Promise<string> {
  const text = message || writtenText(msg);
  if (isVoiceNoteText(msg.messageText) && !msg.picture) {
    return `(תמלול של הודעה קולית) ${text}`;
  }
  if (!msg.picture) {
    return text;
  }
  const { tenantId, userId } = owner;
  const file = userId
    ? await keepInboundPicture(
        projectFileStore(sb),
        { tenantId, userId },
        msg.picture,
      )
    : null;
  const note = file
    ? `(צורפה תמונה. כדי לראות אותה: הכלי ${VIEW_PICTURE_TOOL} עם file="${file}")`
    : "(צורפה תמונה שלא הצלחנו לקרוא. יש לומר זאת, ולא לנחש מה רואים בה)";
  return `${note} ${text}`.trim();
}
