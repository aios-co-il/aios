// Contacts are matched by the last 9 digits of their phone, so 05... and
// 972... forms of one number find the same client or lead.

/** The phone's last 9 digits. */
export function lastNineDigits(phone: string): string {
  const digitsOnly = phone.replace(/\D/g, "");
  return digitsOnly.slice(-9);
}
