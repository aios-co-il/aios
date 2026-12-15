/** A message part in Gmail's format=full shape; intake builds messages in this shape. */
export type GmailPart = {
  partId?: string;
  mimeType?: string;
  filename?: string;
  headers?: Array<{ name: string; value: string }>;
  body?: { attachmentId?: string; data?: string; size?: number };
  parts?: Array<GmailPart>;
};

/** A full message: its id and MIME tree. */
export type GmailMessage = { id: string; payload: GmailPart };

/** A header of the message, or "" when it has none. */
export function messageHeader(message: GmailMessage, name: string): string {
  const wanted = name.toLowerCase();

  return (
    message.payload.headers?.find(
      (header) => header.name.toLowerCase() === wanted,
    )?.value ?? ""
  );
}

/** The sender's address, lowercased. */
export function senderEmail(from: string): string {
  return (from.match(/<([^>]+)>/)?.[1] ?? from).trim().toLowerCase();
}

/** The sender's display name without quotes, or "" when the header has only an address. */
export function senderName(from: string): string {
  const name = from.replace(/<[^>]*>/, "").trim();

  return name.replace(/^"(.*)"$/, "$1").trim();
}
