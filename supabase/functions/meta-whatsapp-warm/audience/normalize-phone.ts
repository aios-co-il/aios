// Phone numbers as the line stores them: Israeli digits with 972, no 0 prefix.
import { digitsOnly } from "../../_shared/meta-whatsapp.ts";

/** Digits only, 00 and a local leading 0 turned into 972; null when empty. */
export function normalizePhone(raw: string | null | undefined): string | null {
  if (!raw) {
    return null;
  }
  let digits = digitsOnly(String(raw).split("@")[0]).replace(/^00/, "");
  if (!digits) {
    return null;
  }
  if (digits.startsWith("0") && digits.length >= 9) {
    digits = `972${digits.slice(1)}`;
  }
  if (digits.startsWith("9720")) {
    digits = `972${digits.slice(4)}`;
  }
  return digits;
}
