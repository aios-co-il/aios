/** Structured WhatsApp flow logs — no secrets, message bodies, or full phone numbers. */

export function maskPhoneDigits(
  phone: string | null | undefined,
): string | null {
  if (!phone) {
    return null;
  }
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 4) {
    return "***";
  }
  return `***${digits.slice(-4)}`;
}

export function waFlowLog(hop: string, fields: Record<string, unknown>): void {
  console.log(
    JSON.stringify({
      event: "wa_flow",
      hop,
      ...fields,
    }),
  );
}
