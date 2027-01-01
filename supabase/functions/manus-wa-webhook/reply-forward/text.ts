import { normalizeNotifyPhone } from "../../_shared/carmen-notify-target.ts";

const MAX_REPLY_CHARS = 3000;
const MAX_ANSWERED_CHARS = 120;

export type ForwardedReply = {
  name: string | null;
  phone: string;
  text: string;
  /** The message the reply answers. */
  answered: string;
};

/**
 * What the person gets: who answered, their words and what they answer. Every line of the reply
 * is a WhatsApp quote, so neither the person nor their Claude, which reads this chat, takes an
 * outsider's words for the assistant's.
 */
export function forwardText(reply: ForwardedReply): string {
  const phone = shownPhone(reply.phone);
  const name = oneLine(reply.name ?? "");
  const who = name && name !== phone ? `${name} (${phone})` : phone;
  const quoted = cut(reply.text.trim(), MAX_REPLY_CHARS)
    .split(/\r\n|\r|\n|\u2028|\u2029/)
    .map((line) => `> ${line}`)
    .join("\n");
  const answered = cut(oneLine(reply.answered), MAX_ANSWERED_CHARS);
  const about = answered ? `\n\nבתשובה להודעה ששלחתי: "${answered}"` : "";

  return `התקבלה תשובה מ-${who}:\n${quoted}${about}`;
}

/** An Israeli phone in its local form, any other with its +. */
function shownPhone(phone: string): string {
  const full = normalizeNotifyPhone(phone) ?? phone;
  return full.startsWith("972") ? `0${full.slice(3)}` : `+${full}`;
}

/** The text on one line with single spaces. */
function oneLine(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

/** The text up to `max` characters, marked when cut. */
function cut(text: string, max: number): string {
  const chars = Array.from(text);
  return chars.length > max ? `${chars.slice(0, max).join("")}…` : text;
}
