// The spellings of one phone number that a stored contact may use.

/** The number without spaces, dashes, brackets or plus signs. */
function normalizePhone(phone: string): string {
  if (!phone) {
    return "";
  }
  return phone.replace(/[\s\-()+]/g, "");
}

/** The number as given, with 972 and 0 swapped, and with a + before 972. */
export function phoneVariations(phone: string): Array<string> {
  const normalized = normalizePhone(phone);
  const variations = new Set<string>([normalized]);
  if (normalized.startsWith("972")) {
    variations.add("0" + normalized.slice(3));
  }
  if (normalized.startsWith("0")) {
    variations.add("972" + normalized.slice(1));
  }
  if (normalized.startsWith("972")) {
    variations.add("+" + normalized);
  }
  return Array.from(variations);
}
