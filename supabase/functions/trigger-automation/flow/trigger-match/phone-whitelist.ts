export interface PhoneWhitelistCheck {
  allowed: boolean;
  senderPhone: string;
  senderNorm: string;
  allowedNorm: Array<string>;
}

function normalizePhone(p: string): string {
  return String(p || "")
    .replace(/\D/g, "")
    .slice(-9);
}

/** Compares the sender (`sender_phone`, else `phone`) by its last nine digits. */
export function checkPhoneWhitelist(
  data: any,
  allowedPhones: Array<string>,
): PhoneWhitelistCheck {
  const senderPhone = String(data.sender_phone || data.phone || "").trim();
  const senderNorm = normalizePhone(senderPhone);
  const allowedNorm = allowedPhones.map(normalizePhone).filter(Boolean);
  return {
    allowed: Boolean(senderNorm) && allowedNorm.includes(senderNorm),
    senderPhone,
    senderNorm,
    allowedNorm,
  };
}
