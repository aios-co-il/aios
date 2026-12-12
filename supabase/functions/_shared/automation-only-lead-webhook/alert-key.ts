/** The content key that marks two lead alerts as the same lead. */

/** Hex SHA-256 of the text. */
export const digest = async (value: string) => {
  const bytes = new TextEncoder().encode(value);
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
};

const phoneLast9 = (value: string | null | undefined): string =>
  String(value ?? "")
    .replace(/\D/g, "")
    .slice(-9);

/** Client phone, lead name, lead phone and lead email, normalized and joined. */
export const leadAlertContentKey = (parts: {
  clientPhone: string;
  leadName: string;
  leadPhone: string;
  leadEmail: string;
}) =>
  [
    phoneLast9(parts.clientPhone),
    String(parts.leadName ?? "")
      .trim()
      .toLowerCase(),
    phoneLast9(parts.leadPhone),
    String(parts.leadEmail ?? "")
      .trim()
      .toLowerCase(),
  ].join("|");
