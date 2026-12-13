/** Digits only, with a 972 prefix turned into a leading 0. */
export function normalizePhone(phone: string): string {
  if (!phone) {
    return "";
  }
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("972")) {
    return "0" + digits.slice(3);
  }
  return digits;
}

/** The ways the same phone may be written: normalized, as given (no spaces), 972/+972, and 0XX-/0XX spaced. */
export function getPhoneVariations(phone: string): Array<string> {
  if (!phone) {
    return [];
  }
  const normalized = normalizePhone(phone);
  const variations = new Set<string>();
  variations.add(normalized);
  variations.add(phone.replace(/\s/g, ""));
  if (normalized.startsWith("0")) {
    variations.add("972" + normalized.slice(1));
    variations.add("+972" + normalized.slice(1));
  }
  if (normalized.startsWith("0") && normalized.length >= 10) {
    const areaCode = normalized.slice(0, 3);
    const rest = normalized.slice(3);
    variations.add(`${areaCode}-${rest}`);
    variations.add(`${areaCode} ${rest}`);
  }
  return Array.from(variations);
}
