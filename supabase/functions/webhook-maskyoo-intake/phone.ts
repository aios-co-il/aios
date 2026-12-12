/** Phone formats of Maskyoo calls: local for matching, 972 for storage. */

/** Digits only, Israeli numbers in local 0XXXXXXXXX form. */
export function normalizePhone(
  phone: string | null | undefined,
): string | null {
  if (!phone) {
    return null;
  }
  let cleaned = phone.replace(/\D/g, "");
  if (cleaned.startsWith("972")) {
    cleaned = "0" + cleaned.slice(3);
  } else if (cleaned.startsWith("0")) {
    // Already in local format
  } else if (cleaned.length === 9) {
    // Assume missing leading 0
    cleaned = "0" + cleaned;
  }
  return cleaned;
}

/** The stored form, 972XXXXXXXXX. */
export function formatPhoneForStorage(
  phone: string | null | undefined,
): string | null {
  const normalized = normalizePhone(phone);
  if (!normalized) {
    return null;
  }
  if (normalized.startsWith("0")) {
    return "972" + normalized.slice(1);
  }
  return normalized;
}

/** Whether two phones are the same number, whatever their formatting. */
export function phonesMatch(
  phone1: string | null | undefined,
  phone2: string | null | undefined,
): boolean {
  const n1 = normalizePhone(phone1);
  const n2 = normalizePhone(phone2);
  if (!n1 || !n2) {
    return false;
  }
  return n1 === n2;
}
