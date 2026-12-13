/**
 * The `to` address manage-manus-wa hands the gateway's /send/text.
 * A WhatsApp group id ("<digits>@g.us") goes as it is: read as a phone, it
 * became "972<group digits>", a number that is no one's, and the group never
 * got the message. Anything else is a phone and gets the country code.
 */

const GROUP_JID = /^\d+(-\d+)?@g\.us$/;

/** The gateway address for `input`: a group id unchanged, else a phone with `defaultCc`. */
export function sendAddress(input: string, defaultCc = "972"): string {
  const trimmed = (input || "").trim();
  if (GROUP_JID.test(trimmed)) {
    return trimmed;
  }
  return normalizePhone(trimmed, defaultCc);
}

function normalizePhone(input: string, defaultCc: string): string {
  let d = input.replace(/[^0-9]/g, "");
  if (d.startsWith("00")) {
    d = d.slice(2);
  }
  if (d.startsWith(defaultCc)) {
    return d;
  }
  if (d.startsWith("0")) {
    return defaultCc + d.slice(1);
  }
  return defaultCc + d;
}
