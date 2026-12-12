// Phone formats ManyChat accepts: Israeli numbers as 972…, international
// ones as dialled, and the variants a subscriber lookup tries. Shared by the
// ManyChat lead sync functions.

const INTERNATIONAL_PREFIXES = [
  "1",
  "44",
  "49",
  "43",
  "33",
  "39",
  "34",
  "31",
  "32",
  "41",
  "61",
  "81",
  "86",
  "91",
];

/** Whether the phone is international (non-Israeli). */
export function isInternationalPhone(phone: string): boolean {
  if (!phone) {
    return false;
  }
  const trimmed = phone.trim();
  if (trimmed.startsWith("+") && !trimmed.startsWith("+972")) {
    return true;
  }
  if (trimmed.startsWith("00") && !trimmed.startsWith("00972")) {
    return true;
  }
  const digits = trimmed.replace(/\D/g, "");
  if (
    digits.length >= 10 &&
    !digits.startsWith("972") &&
    !digits.startsWith("0")
  ) {
    for (const prefix of INTERNATIONAL_PREFIXES) {
      if (digits.startsWith(prefix) && digits.length >= prefix.length + 8) {
        return true;
      }
    }
  }
  return false;
}

/** An international phone as +digits. */
export function formatInternationalPhone(phone: string): string {
  const trimmed = phone.trim();
  if (trimmed.startsWith("+")) {
    return trimmed.replace(/[^\d+]/g, "");
  }
  if (trimmed.startsWith("00")) {
    return "+" + trimmed.slice(2).replace(/\D/g, "");
  }
  return "+" + trimmed.replace(/\D/g, "");
}

/** An Israeli phone's digits without 972 or the leading 0. */
export function normalizePhone(phone: string): string {
  if (!phone) {
    return "";
  }
  let cleaned = phone.replace(/\D/g, "");
  if (cleaned.startsWith("972")) {
    cleaned = cleaned.slice(3);
  }
  if (cleaned.startsWith("0")) {
    cleaned = cleaned.slice(1);
  }
  return cleaned;
}

/** The phone as ManyChat stores it: digits with the country code, no plus. */
export function formatPhoneForManyChat(phone: string): string {
  if (isInternationalPhone(phone)) {
    const formatted = formatInternationalPhone(phone);
    return formatted.startsWith("+") ? formatted.slice(1) : formatted;
  }
  const cleaned = normalizePhone(phone);
  return `972${cleaned}`;
}

/** The forms of the phone a subscriber lookup tries, in order. */
export function getPhoneLookupCandidates(phone: string): Array<string> {
  if (isInternationalPhone(phone)) {
    const formatted = formatInternationalPhone(phone);
    const withoutPlus = formatted.startsWith("+")
      ? formatted.slice(1)
      : formatted;
    return [formatted, withoutPlus].filter(Boolean);
  }
  const cleaned = normalizePhone(phone);
  if (!cleaned) {
    return [];
  }
  const withCountry = `972${cleaned}`;
  return [`+${withCountry}`, withCountry, `0${cleaned}`, cleaned].filter(
    Boolean,
  );
}
