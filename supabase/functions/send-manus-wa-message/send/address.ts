// send-manus-wa-message: where the message goes.
import { lineSetting } from "../../_shared/report-sender/line-access.ts";
import type { SenderLine } from "../../_shared/report-sender/line-store.ts";
import { toGatewayPhone } from "../../_shared/telephony/phone.ts";

/**
 * A group's chat id as is (e.g. "1234567890-9876543210@g.us"); otherwise the
 * phone in gateway form, with the line's country code when it is 1-3 digits.
 */
export function addressFor(
  groupChatId: string | undefined,
  phoneNumber: unknown,
  line: SenderLine,
): string {
  if (groupChatId) {
    return groupChatId;
  }
  const cc =
    lineSetting(line.settings, "country_code") ??
    lineSetting(line.settings, "default_country_code") ??
    "972";
  return toGatewayPhone(
    String(phoneNumber || ""),
    /^\d{1,3}$/.test(cc) ? cc : "972",
  );
}
