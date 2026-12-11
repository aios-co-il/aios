import type { CarmenAutomationConfig } from "../../../carmen-config.ts";
import type { InboundPicture } from "../../whatsapp-picture/turn.ts";
import { escapeRegExp } from "../call-words.ts";
import {
  CARMEN_NAME_VARIANT_RE,
  invokingCallWord,
  resolveTriggerKeywords,
  withoutInvokingCallWord,
} from "../trigger-keywords.ts";

/** The request Carmen answers when a picture came with nothing but her call word. */
const PICTURE_ONLY_TEXT = "[תמונה]";

/** The opening message without the words that called Carmen. */
export function requestAfterKeyword(
  messageText: string,
  config: CarmenAutomationConfig,
  triggerKeywords: Array<string>,
  picture: InboundPicture | null | undefined,
): string {
  let contentAfterKeyword = messageText.replace(/🎤/g, ""); // strip the voice-transcript marker
  const ownKeywords = resolveTriggerKeywords(config);
  // A character's call word is removed only if it is what called Carmen; the
  // same or another call word later in the request stays (a name to write to).
  const invoking = invokingCallWord(
    contentAfterKeyword,
    triggerKeywords,
    ownKeywords,
  );
  for (const k of ownKeywords) {
    // Keywords are typed by admins and users, so they are matched literally.
    contentAfterKeyword = contentAfterKeyword.replace(
      new RegExp(escapeRegExp(k), "gi"),
      "",
    );
  }
  if (invoking) {
    contentAfterKeyword = withoutInvokingCallWord(
      contentAfterKeyword,
      new RegExp(escapeRegExp(invoking), "i"),
    );
  }
  contentAfterKeyword = contentAfterKeyword
    .replace(CARMEN_NAME_VARIANT_RE, "") // strip "קרמן"/"כארמן" voice spellings
    .trim();

  // A picture sent with the keyword is the request itself: Carmen answers it.
  if (picture && contentAfterKeyword.length <= 2) {
    contentAfterKeyword = PICTURE_ONLY_TEXT;
  }
  return contentAfterKeyword;
}
