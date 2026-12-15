// send-green-api-message: the WhatsApp chat id a send goes to.
import { lineSetting } from "../../_shared/report-sender/line-access.ts";
import type { SenderLine } from "../../_shared/report-sender/line-store.ts";

/**
 * The group's chat, else the phone as `<digits>@c.us` in international
 * form: a leading 00 is dropped, and a number not already starting with the
 * line's country code (digits only, else 972) gets it, replacing a leading 0.
 */
export function chatIdFor(
  groupChatId: string | undefined,
  phoneNumber: unknown,
  line: SenderLine,
): string {
  if (groupChatId) {
    return groupChatId;
  }
  let digits = String(phoneNumber || "").replace(/[^0-9]/g, "");
  if (digits.startsWith("00")) {
    digits = digits.slice(2);
  }
  const countryCode = lineCountryCode(line);
  if (digits.startsWith(countryCode)) {
    return `${digits}@c.us`;
  }
  const national = digits.startsWith("0") ? digits.slice(1) : digits;
  return `${countryCode}${national}@c.us`;
}

/** The line's 1-3 digit country code, else Israel's. */
function lineCountryCode(line: SenderLine): string {
  const configured =
    lineSetting(line.settings, "country_code") ??
    lineSetting(line.settings, "default_country_code") ??
    "";
  return configured && /^(\d{1,3})$/.test(configured) ? configured : "972";
}
