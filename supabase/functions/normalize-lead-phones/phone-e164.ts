// Lead phone normalization: international numbers keep their country code,
// Israeli local numbers become +972 E.164, anything else is unrecognized (null).

// Check if phone is international (non-Israeli)
function isInternationalPhone(phone: string): boolean {
  if (!phone) {
    return false;
  }
  const trimmed = phone.trim();
  // Starts with + and NOT +972
  if (trimmed.startsWith("+") && !trimmed.startsWith("+972")) {
    return true;
  }
  // Starts with 00 and NOT 00972
  if (trimmed.startsWith("00") && !trimmed.startsWith("00972")) {
    return true;
  }
  // Check for common international country codes
  const digits = trimmed.replace(/\D/g, "");
  if (
    digits.length >= 10 &&
    !digits.startsWith("972") &&
    !digits.startsWith("0")
  ) {
    const intlPrefixes = [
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
    for (const prefix of intlPrefixes) {
      if (digits.startsWith(prefix) && digits.length >= prefix.length + 8) {
        return true;
      }
    }
  }
  return false;
}

export function normalizePhoneIsraelToE164(phoneRaw: string): string | null {
  if (!phoneRaw) {
    return null;
  }

  const trimmed = phoneRaw.trim();
  if (!trimmed) {
    return null;
  }

  // Check if international - keep original country code
  if (isInternationalPhone(trimmed)) {
    if (trimmed.startsWith("+")) {
      const digits = trimmed.replace(/\D/g, "");
      return digits ? `+${digits}` : null;
    }
    if (trimmed.startsWith("00")) {
      const digits = trimmed.replace(/\D/g, "");
      const without00 = digits.startsWith("00") ? digits.slice(2) : digits;
      return without00 ? `+${without00}` : null;
    }
    // Already starts with country code digits
    const digits = trimmed.replace(/\D/g, "");
    return digits ? `+${digits}` : null;
  }

  // Keep +972 numbers as-is (already normalized Israeli)
  if (trimmed.startsWith("+972")) {
    const digits = trimmed.replace(/\D/g, "");
    return digits ? `+${digits}` : null;
  }

  // 00972 prefix -> +972
  if (trimmed.startsWith("00972")) {
    const digits = trimmed.replace(/\D/g, "");
    const without00 = digits.slice(2); // Remove the 00
    return without00 ? `+${without00}` : null;
  }

  // Israel heuristics for local numbers
  let digits = trimmed.replace(/\D/g, "");
  if (!digits) {
    return null;
  }

  // Remove leading country code 972 if present
  if (digits.startsWith("972")) {
    digits = digits.slice(3);
  }
  // Remove leading 0 if present
  if (digits.startsWith("0")) {
    digits = digits.slice(1);
  }

  // Most Israeli numbers after removing 0 are 8-9 digits (landline/mobile)
  if (digits.length < 8 || digits.length > 9) {
    return null;
  }

  return `+972${digits}`;
}
